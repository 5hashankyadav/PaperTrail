import { createApp } from "./app.ts";
createApp(process.env.DB_FILE ?? "papertrail.sqlite").listen(3000, () =>
  console.log("http://localhost:3000"),
);
