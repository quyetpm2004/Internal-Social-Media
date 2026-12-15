DELETE r1 FROM `template_approval_rules` r1
JOIN `template_approval_rules` r2
  ON r1.`transition_id` = r2.`transition_id` AND r1.`id` > r2.`id`;

DELETE r1 FROM `project_approval_rules` r1
JOIN `project_approval_rules` r2
  ON r1.`transition_id` = r2.`transition_id` AND r1.`id` > r2.`id`;

ALTER TABLE `template_approval_rules` DROP FOREIGN KEY `template_approval_rules_project_role_id_fkey`;

ALTER TABLE `project_approval_rules` DROP FOREIGN KEY `project_approval_rules_project_role_id_fkey`;

DROP INDEX `template_approval_rules_project_role_id_idx` ON `template_approval_rules`;

DROP INDEX `project_approval_rules_project_role_id_idx` ON `project_approval_rules`;

ALTER TABLE `template_approval_rules` DROP COLUMN `approver_type`,
    DROP COLUMN `min_approvals`,
    DROP COLUMN `project_role_id`,
    DROP COLUMN `task_role`;

ALTER TABLE `project_approval_rules` DROP COLUMN `approver_type`,
    DROP COLUMN `min_approvals`,
    DROP COLUMN `project_role_id`,
    DROP COLUMN `task_role`;

ALTER TABLE `task_members` MODIFY `task_role` ENUM('ASSIGNEE', 'REVIEWER', 'REPORTER') NOT NULL;
