import app from "./app.js";
import { env } from "./lib/env.js";
import { logger } from "./lib/logger.js";
import { startAlertJob } from "./modules/notifications/alerts.js";
import { startNotificationEmailJob } from "./modules/notifications/notificationEmails.js";
import { startUploadCleanupJob } from "./modules/uploads/uploads.service.js";

app.listen(env.PORT, () => {
	logger.info(`Server is running on port ${env.PORT}`);
	startUploadCleanupJob();
	startAlertJob();
	startNotificationEmailJob();
});
