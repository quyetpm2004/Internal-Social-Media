-- DeleteData
DELETE d FROM `task_dependencies` d
JOIN (
  SELECT g.`id`
  FROM `task_dependency_groups` g
  JOIN `task_dependencies` x ON x.`group_id` = g.`id`
  WHERE g.`logic_type` = 'OR'
  GROUP BY g.`id`
  HAVING COUNT(*) > 1
) og ON og.`id` = d.`group_id`;
-- DropForeignKey
ALTER TABLE `task_dependencies` DROP FOREIGN KEY `task_dependencies_group_id_fkey`;

-- DropForeignKey
ALTER TABLE `task_dependency_groups` DROP FOREIGN KEY `task_dependency_groups_selected_dependency_id_fkey`;

-- DropForeignKey
ALTER TABLE `task_dependency_groups` DROP FOREIGN KEY `task_dependency_groups_task_id_fkey`;

-- DropIndex
DROP INDEX `task_dependencies_group_id_idx` ON `task_dependencies`;

-- AlterTable
ALTER TABLE `task_dependencies` DROP COLUMN `group_id`;

-- DropTable
DROP TABLE `task_dependency_groups`;

