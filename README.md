# LINE家計簿

夫婦それぞれがLINE Botとの1対1トークから共有支出を登録し、Google
スプレッドシートへ保存する試作品です。

## できること

- `食費 1280 スーパー` で共有支出を即時登録
- `2500` のように金額だけ送ると、8カテゴリの選択ボタンを表示
- `精算 60000 家賃・光熱費` で夫婦間の負担調整を登録
- `取消` で自分の直前の有効な記録を確認後に取り消し
- 登録済みの夫婦2アカウント以外からの記録を拒否
- 毎月、共有支出・カテゴリ別合計・支払額・精算・実質負担を個別通知
- LINE Webhookの署名検証

自然文、個人収支、固定費の自動記録、Web管理画面は試作品の対象外です。

## 入力形式

```text
食費 1280 スーパー
日用品 １，９８０ 洗剤
2500
精算 60000 家賃・光熱費
取消
```

カテゴリは次の8つです。

```text
食費 / 日用品 / 住居 / 水道光熱 / 交通 / 医療 / 娯楽 / その他
```

## 構成

```text
LINE Messaging API
  → Node.js Webhook
  → Google Sheets API
  → 共有スプレッドシート

Cloud Scheduler
  → POST /cron/monthly
  → 夫婦それぞれへ月次通知
```

Node.js 20以上だけで動作し、npmパッケージへの依存はありません。

## スプレッドシートの準備

1. 夫婦で共有するGoogleスプレッドシートを作成します。
2. URLの `/d/` と `/edit` の間にある値を `SPREADSHEET_ID` として控えます。
3. Google CloudでGoogle Sheets APIを有効化します。
4. サービスアカウントを作成し、JSONキーを取得します。
5. スプレッドシートをサービスアカウントの `client_email` に「編集者」として共有します。

シートタブとヘッダーは `/admin/initialize` の初回実行時に作成されます。

## LINEの準備

1. LINE公式アカウントとMessaging APIチャネルを作成します。
2. Channel secretと長期Channel access tokenを取得します。
3. LINE公式アカウントの応答メッセージとあいさつメッセージを無効にします。
4. Webhook URLを `https://公開URL/webhook` に設定し、Webhookを有効にします。
5. 夫婦それぞれが公式アカウントを友だち追加します。

初回だけ仮のユーザーIDで起動し、Botへメッセージを送ると、本人の登録用
LINEユーザーIDが返信されます。取得後、`USERS_JSON` を夫婦の実IDへ変更して
再デプロイしてください。

## 環境変数

[`.env.example`](./.env.example) に必要項目を記載しています。

| 変数 | 内容 |
|---|---|
| `LINE_CHANNEL_SECRET` | LINE DevelopersのChannel secret |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINEの長期Channel access token |
| `SPREADSHEET_ID` | 共有スプレッドシートID |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | サービスアカウントJSON全体 |
| `USERS_JSON` | 夫婦2人のLINEユーザーIDと表示名 |
| `CRON_SECRET` | 管理API用の十分に長いランダム文字列 |
| `TIME_ZONE` | 通常は `Asia/Tokyo` |
| `SHEET_NAME` | 通常は `transactions` |

`GOOGLE_SERVICE_ACCOUNT_JSON`、LINEトークン、`CRON_SECRET` はGitへ保存せず、
公開環境のシークレット機能へ登録してください。

## ローカル確認

```bash
npm test
npm run check
```

実サービスをローカル起動する場合は環境変数を設定して実行します。

```bash
npm start
```

ヘルスチェック：

```bash
curl http://localhost:8080/health
```

## 初期化

公開後、次の管理APIを1回実行します。

```bash
curl -X POST \
  -H "x-admin-secret: CRON_SECRETの値" \
  https://公開URL/admin/initialize
```

これにより、`transactions` シートと次の列が作られます。

```text
記録ID / 日時 / 入力者 / 種別 / カテゴリ / 金額 /
メモ / 精算先 / 状態 / 取消日時
```

取消時は行を削除せず、状態を `取消済み` に変更します。

## 月次通知

毎月1日午前8時に、次のリクエストを送るスケジュールを設定します。

```bash
curl -X POST \
  -H "x-admin-secret: CRON_SECRETの値" \
  https://公開URL/cron/monthly
```

Google Cloud Schedulerを使う場合はタイムゾーンを `Asia/Tokyo`、cronを
`0 8 1 * *` に設定します。リトライによる二重通知を防ぐため、Schedulerの
リトライ回数は0を推奨します。

## Cloud Runへの配置

このリポジトリには [`Dockerfile`](./Dockerfile) が含まれています。
Cloud Runへはソースから直接デプロイできます。

```bash
gcloud run deploy line-household-book \
  --source . \
  --region asia-northeast1 \
  --allow-unauthenticated
```

Webhookを受けるためサービス自体は外部アクセス可能にし、LINE署名で正規の
Webhookだけを受理します。管理APIは `CRON_SECRET` で保護します。

## データの考え方

`精算` は支出合計には含めません。実質負担は次の式で計算します。

```text
実質負担 = 本人が支払った共有支出 + 相手へ送った精算 - 相手から受け取った精算
```

そのため、妻が家賃と光熱費を払い、夫が毎月定額を妻へ送る場合も、実際の
負担に近い月次表示になります。
