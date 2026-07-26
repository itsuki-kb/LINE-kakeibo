import { CATEGORIES } from "./constants.mjs";

export const textMessage = text => ({ type: "text", text });

export function categoryPrompt(amount) {
  return {
    type: "text",
    text: `${amount.toLocaleString("ja-JP")}円のカテゴリを選んでください。`,
    quickReply: {
      items: CATEGORIES.map(category => ({
        type: "action",
        action: {
          type: "postback",
          label: category,
          displayText: category,
          data: new URLSearchParams({
            action: "category",
            category,
            amount: String(amount)
          }).toString()
        }
      }))
    }
  };
}

export function cancelConfirmation(record) {
  const label = record.category || record.type;
  return {
    type: "template",
    altText: `${label} ${record.amount.toLocaleString("ja-JP")}円を取り消しますか？`,
    template: {
      type: "confirm",
      text: `${label} ${record.amount.toLocaleString("ja-JP")}円を取り消しますか？`,
      actions: [
        {
          type: "postback",
          label: "取り消す",
          displayText: "取り消す",
          data: new URLSearchParams({
            action: "cancel",
            id: record.id
          }).toString()
        },
        {
          type: "message",
          label: "やめる",
          text: "やめる"
        }
      ]
    }
  };
}
