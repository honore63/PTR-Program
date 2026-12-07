import "dotenv/config";
import app from "./app.js";

const port = Number(process.env.API_PORT || process.env.PORT || 8089);
const host = process.env.API_HOST || "127.0.0.1";

app.listen(port, host, () => {
  console.log(`PTRP Neon PostgreSQL API listening at http://${host}:${port}`);
});
