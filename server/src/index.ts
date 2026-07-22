import "dotenv/config";
import { createApp } from "./app";
import { logger } from "./config/logger";

const PORT = process.env.PORT || 4000;

const app = createApp();

app.listen(PORT, () => {
  logger.info(`Shoe Store server listening on port ${PORT}`);
});
