DELETE FROM `task_members` WHERE `task_role` = 'REVIEWER';
DELETE FROM `template_approval_rules` WHERE `task_role` = 'REVIEWER';
DELETE FROM `project_approval_rules` WHERE `task_role` = 'REVIEWER';

ALTER TABLE `task_members` MODIFY `task_role` ENUM('ASSIGNEE', 'REPORTER') NOT NULL;
ALTER TABLE `template_approval_rules` MODIFY `task_role` ENUM('ASSIGNEE', 'REPORTER') NULL;
ALTER TABLE `project_approval_rules` MODIFY `task_role` ENUM('ASSIGNEE', 'REPORTER') NULL;
