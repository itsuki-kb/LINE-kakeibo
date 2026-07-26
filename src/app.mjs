import { randomUUID } from "node:crypto";
import { parseCommand } from "./parser.mjs";
import { categoryPrompt, cancelConfirmation, textMessage } from "./messages.mjs";
import { CATEGORIES } from "./constants.mjs";
import { formatTimestamp, previousMonth } from "./time.mjs";
import { formatMonthlySummary, summarize } from "./summary.mjs";

const yen = amount => `${amount.toLocaleString("ja-JP")}円`;

export class HouseholdBookApp {
  constructor({ store, line, users, timeZone = "Asia/Tokyo", now = () => new Date() }) {
    this.store = store;
    this.line = line;
    this.users = users;
    this.timeZone = timeZone;
    this.now = now;
  }

  findUser(userId) {
    return this.users.find(user => user.id === userId) || null;
  }

  partnerOf(user) {
    return this.users.find(candidate => candidate.id !== user.id);
  }

  async handleEvent(event) {
    const user = this.findUser(event.source?.userId);
    if (!event.replyToken) return;
    if (!user) {
      if (event.source?.userId) {
        await this.line.reply(event.replyToken, [
          textMessage(
            `このBotにはまだ登録されていません。\n管理者用LINEユーザーID:\n${event.source.userId}`
          )
        ]);
      }
      return;
    }

    if (event.type === "message" && event.message?.type === "text") {
      await this.handleText(event, user);
      return;
    }
    if (event.type === "postback") {
      await this.handlePostback(event, user);
    }
  }

  async handleText(event, user) {
    const command = parseCommand(event.message.text);
    if (command.kind === "amount-only") {
      await this.line.reply(event.replyToken, [categoryPrompt(command.amount)]);
      return;
    }
    if (command.kind === "expense") {
      await this.recordExpense(command, user);
      await this.line.reply(event.replyToken, [
        textMessage(`${command.category}・${yen(command.amount)}を共有家計に記録しました。`)
      ]);
      return;
    }
    if (command.kind === "settlement") {
      const partner = this.partnerOf(user);
      await this.store.append({
        id: randomUUID(),
        timestamp: formatTimestamp(this.now(), this.timeZone),
        inputter: user.name,
        type: "精算",
        category: "",
        amount: command.amount,
        memo: command.memo,
        settlementTo: partner.name
      });
      await this.line.reply(event.replyToken, [
        textMessage(`${user.name} → ${partner.name}の精算${yen(command.amount)}を記録しました。`)
      ]);
      return;
    }
    if (command.kind === "cancel") {
      const latest = await this.store.latestActiveBy(user.name);
      await this.line.reply(event.replyToken, [
        latest
          ? cancelConfirmation(latest)
          : textMessage("取り消せる記録がありません。")
      ]);
      return;
    }
    if (event.message.text === "やめる") {
      await this.line.reply(event.replyToken, [textMessage("取消をやめました。")]);
      return;
    }
    await this.line.reply(event.replyToken, [
      textMessage("形式を確認してください。\n例：食費 1280 スーパー\nまたは：精算 60000 家賃・光熱費")
    ]);
  }

  async handlePostback(event, user) {
    const data = new URLSearchParams(event.postback?.data || "");
    const action = data.get("action");

    if (action === "category") {
      const category = data.get("category");
      const amount = Number(data.get("amount"));
      if (!CATEGORIES.includes(category) || !Number.isSafeInteger(amount) || amount <= 0) {
        await this.line.reply(event.replyToken, [textMessage("カテゴリ入力を確認できませんでした。")]);
        return;
      }
      await this.recordExpense({ category, amount, memo: "" }, user);
      await this.line.reply(event.replyToken, [
        textMessage(`${category}・${yen(amount)}を共有家計に記録しました。`)
      ]);
      return;
    }

    if (action === "cancel") {
      const cancelled = await this.store.cancel(
        data.get("id"),
        user.name,
        formatTimestamp(this.now(), this.timeZone)
      );
      await this.line.reply(event.replyToken, [
        cancelled
          ? textMessage(`${cancelled.category || cancelled.type}・${yen(cancelled.amount)}を取消済みにしました。`)
          : textMessage("対象の記録は見つからないか、すでに取消済みです。")
      ]);
    }
  }

  async recordExpense(command, user) {
    await this.store.append({
      id: randomUUID(),
      timestamp: formatTimestamp(this.now(), this.timeZone),
      inputter: user.name,
      type: "支出",
      category: command.category,
      amount: command.amount,
      memo: command.memo,
      settlementTo: ""
    });
  }

  async sendPreviousMonthSummary() {
    const target = previousMonth(this.now(), this.timeZone);
    const rows = await this.store.list();
    const result = summarize(rows, this.users, target.key);
    const message = textMessage(formatMonthlySummary(result, this.users, target));
    await Promise.all(this.users.map(user => this.line.push(user.id, [message])));
    return { target, result };
  }
}
