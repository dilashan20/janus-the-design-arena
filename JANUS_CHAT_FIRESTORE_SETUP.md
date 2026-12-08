# JANUS Chat — Firestore installation

This patch moves **chat conversations, members, messages, read receipts and unread counts** to Firestore. Member directory lookup remains on the existing JANUS Accounts sheet. The existing chat sheets are retained as a rollback copy. No account, application, upload, admin, voting or winners code is changed.

## 1. Add the new Apps Script file

In the existing JANUS BACKEND Apps Script project:
1. Click **+** beside Files → **Script**.
2. Name it `JanusChatFirestore`.
3. Copy the complete contents of `JANUS_CHAT_FIRESTORE.gs` into it and Save.

Do not replace the existing `Code.gs`.

## 2. Copy existing chat data before switching

In the Apps Script function selector, run `migrateJanusChatSheetsToFirestore` once. Approve the datastore permission if prompted. It copies the existing Chat Conversations, Chat Members and Chat Messages rows into Firestore. It does not delete or modify the Sheets. The copy is safe to repeat; it uses the existing conversation/message IDs.

Then run `testJanusFirestoreChatCollections`. It should complete with `status: SUCCESS`.

## 3. Route the existing chat actions to Firestore

In `Code.gs`, inside the `doPost(e)` switch, change only these six result assignments:

- `chatListConversations`: `janusChatListConversations_(request)` → `janusFsChatListConversations_(request)`
- `chatCreatePrivate`: `janusChatCreatePrivate_(request)` → `janusFsChatCreatePrivate_(request)`
- `chatCreateGroup`: `janusChatCreateGroup_(request)` → `janusFsChatCreateGroup_(request)`
- `chatGetMessages`: `janusChatGetMessages_(request)` → `janusFsChatGetMessages_(request)`
- `chatSendMessage`: `janusChatSendMessage_(request)` → `janusFsChatSendMessage_(request)`
- `chatMarkRead`: `janusChatMarkRead_(request)` → `janusFsChatMarkRead_(request)`

Leave `chatSearchMembers` and `chatHeartbeat` unchanged. They continue to use the JANUS account directory and Apps Script presence cache.

## 4. Keep Firestore client rules closed

In Firebase Console → Firestore Database → Rules, use:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

The website never accesses Firestore directly. Apps Script accesses it using its server-side OAuth token and checks the JANUS session and conversation membership for each chat operation. Never put a service-account private key in the website.

## 5. Deploy and test

Save the Apps Script project, then Deploy → Manage deployments → Edit → New version → Deploy. Keep the existing execution identity, access settings and /exec URL unchanged.

Test with two JANUS accounts:
- search and start a private chat;
- send and receive messages;
- create a group with at least three members;
- verify unread counts and read receipts;
- confirm other JANUS features still load.

Do not delete the three legacy chat sheets until the Firestore version has passed these tests.
