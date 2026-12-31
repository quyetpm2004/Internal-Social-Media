ALTER TABLE `task_proposals` ADD COLUMN `proposed_reviewer_id` INTEGER NULL;

CREATE INDEX `task_proposals_proposed_reviewer_id_idx` ON `task_proposals`(`proposed_reviewer_id`);

ALTER TABLE `task_proposals` ADD CONSTRAINT `task_proposals_proposed_reviewer_id_fkey` FOREIGN KEY (`proposed_reviewer_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

