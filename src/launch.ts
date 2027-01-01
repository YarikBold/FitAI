// Keep the app and its CSS out of the parser's critical path. In WebKit a
// pending entry module can also delay the async Telegram SDK and its ready().
void import('./main.tsx');
