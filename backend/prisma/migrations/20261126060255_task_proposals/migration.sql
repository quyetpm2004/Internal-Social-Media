-- CreateTable
CREATE TABLE `task_proposals` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `project_id` INTEGER NOT NULL,
    `proposer_id` INTEGER NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `estimated_minutes` INTEGER NULL,
    `start_date` DATE NULL,
    `due_date` DATE NULL,
    `task_type_id` INTEGER NULL,
    `phase_id` INTEGER NULL,
    `proposed_assignee_id` INTEGER NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `reviewed_by_id` INTEGER NULL,
    `reviewed_at` DATETIME(3) NULL,
    `reject_reason` TEXT NULL,
    `task_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `task_proposals_task_id_key`(`task_id`),
    INDEX `task_proposals_project_id_status_idx`(`project_id`, `status`),
    INDEX `task_proposals_proposer_id_idx`(`proposer_id`),
    INDEX `task_proposals_proposed_assignee_id_idx`(`proposed_assignee_id`),
    INDEX `task_proposals_reviewed_by_id_idx`(`reviewed_by_id`),
    INDEX `task_proposals_task_type_id_idx`(`task_type_id`),
    INDEX `task_proposals_phase_id_idx`(`phase_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_proposer_id_fkey` FOREIGN KEY (`proposer_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_proposed_assignee_id_fkey` FOREIGN KEY (`proposed_assignee_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_reviewed_by_id_fkey` FOREIGN KEY (`reviewed_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_task_type_id_fkey` FOREIGN KEY (`task_type_id`) REFERENCES `project_task_types`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_phase_id_fkey` FOREIGN KEY (`phase_id`) REFERENCES `project_phases`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_task_id_fkey` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
