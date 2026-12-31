CREATE TABLE `task_extractions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `project_id` INTEGER NOT NULL,
    `created_by_id` INTEGER NOT NULL,
    `source_text` MEDIUMTEXT NOT NULL,
    `meeting_date` DATE NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'READY', 'FAILED', 'SUBMITTED', 'DISCARDED') NOT NULL DEFAULT 'PENDING',
    `drafts` JSON NULL,
    `error_message` VARCHAR(500) NULL,
    `finished_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `task_extractions_project_id_created_by_id_status_idx`(`project_id`, `created_by_id`, `status`),
    INDEX `task_extractions_created_by_id_idx`(`created_by_id`),
    INDEX `task_extractions_status_id_idx`(`status`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `task_extractions` ADD CONSTRAINT `task_extractions_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `task_extractions` ADD CONSTRAINT `task_extractions_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

