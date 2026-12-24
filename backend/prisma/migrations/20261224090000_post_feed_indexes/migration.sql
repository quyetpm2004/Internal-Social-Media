-- CreateIndex
CREATE INDEX `posts_group_id_status_created_at_post_id_idx` ON `posts`(`group_id`, `status`, `created_at`, `post_id`);

-- CreateIndex
CREATE INDEX `posts_user_id_status_created_at_post_id_idx` ON `posts`(`user_id`, `status`, `created_at`, `post_id`);
