import { createBrowserRouter, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/common/ProtectedRoute";
import AuthLayout from "@/components/layout/user/AuthLayout";
import MainLayout from "@/components/layout/user/MainLayout";
import LoginPage from "@/features/auth/pages/LoginPage";
import ProfilePage from "@/features/profile/pages/ProfilePage";
import NotFoundPage from "@/features/not-found/pages/NotFoundPage";
import NewFeedPage from "@/features/new-feed/pages/NewFeedPage";
import SavedPostsPage from "@/features/new-feed/pages/SavedPostsPage";
import GroupListPage from "@/features/group/pages/GroupListPage";
import GroupDetailLayout from "@/features/group/pages/GroupDetailLayout";
import GroupFeedPage from "@/features/group/pages/GroupFeedPage";
import { GroupMembersPage } from "@/features/group/pages/GroupMembersPage";
import { GroupMembersLayout } from "@/features/group/pages/GroupMembersLayout";
import { GroupJoinRequestsPage } from "@/features/group/pages/GroupJoinRequestsPage";

import PostDetailPage from "@/features/new-feed/pages/PostDetailPage";
import PostDetailInGroupPage from "@/features/group/pages/PostDetailInGroupPage";
import GroupSettingPage from "@/features/group/pages/GroupSettingPage";
import { GroupPostReviewPage } from "@/features/group/pages/GroupPostReviewPage";
import GroupMediaPage from "@/features/group/pages/GroupMediaPage";
import GroupFilesPage from "@/features/group/pages/GroupFilesPage";
import SearchPage from "@/features/search/pages/SearchPage";
import ChatLayout from "@/features/chat/pages/ChatLayout";
import ChatEmptyPage from "@/features/chat/pages/ChatEmptyPage";
import ChatConversationPage from "@/features/chat/pages/ChatConversationPage";
import RoleRoute from "@/components/common/RoleRoute";
import AdminRoute from "@/components/common/AdminRoute";
import NonAdminRoute from "@/components/common/NonAdminRoute";
import AdminLayout from "@/components/layout/admin/AdminLayout";
import AdminDashboardPage from "@/features/admin/pages/AdminDashboardPage";
import AdminUsersPage from "@/features/admin/pages/AdminUsersPage";
import AdminPostsPage from "@/features/admin/pages/AdminPostsPage";
import AdminPendingPostsPage from "@/features/admin/pages/AdminPendingPostsPage";
import AdminCommentsPage from "@/features/admin/pages/AdminCommentsPage";
import AdminAuditLogsPage from "@/features/admin/pages/AdminAuditLogsPage";
import AdminPostDetailPage from "@/features/admin/pages/AdminPostDetailPage";
import AdminGroupsPage from "@/features/admin/pages/AdminGroupsPage";
import AdminGroupDetailPage from "@/features/admin/pages/AdminGroupDetailPage";
import ProjectTemplateListPage from "@/features/project-template/pages/ProjectTemplateListPage";
import ProjectTemplateDetailPage from "@/features/project-template/pages/ProjectTemplateDetailPage";
import ProjectListPage from "@/features/project/pages/ProjectListPage";
import ProjectDetailPage from "@/features/project/pages/ProjectDetailPage";
import WorkLayout from "@/components/layout/work/WorkLayout";
import WorkHomePage from "@/features/work/pages/WorkHomePage";
import DepartmentsManagePage from "@/features/work/pages/DepartmentsManagePage";
import DepartmentKpiOverviewPage from "@/features/work/pages/DepartmentKpiOverviewPage";
import DirectorDepartmentLayout from "@/features/work/pages/DirectorDepartmentLayout";
import MyDepartmentPage from "@/features/work/pages/MyDepartmentPage";
import OrgOverviewDetailPage from "@/features/work/pages/OrgOverviewDetailPage";
import MyWorkPage from "@/features/work/pages/MyWorkPage";
import TaskLookupPage from "@/features/work/pages/TaskLookupPage";
import HolidaysPage from "@/features/holiday/pages/HolidaysPage";
import KpiPage from "@/features/work/pages/KpiPage";
import DepartmentDashboardPage from "@/features/department/pages/DepartmentDashboardPage";
import DepartmentMembersPage from "@/features/department/pages/DepartmentMembersPage";
import DepartmentTasksPage from "@/features/department/pages/DepartmentTasksPage";
import DepartmentKpiPage from "@/features/department/pages/DepartmentKpiPage";
import ResetPasswordPage from "@/features/auth/pages/ResetPasswordPage";
import ForgotPasswordPage from "@/features/auth/pages/ForgotPasswordPage";
import RegisterPage from "@/features/auth/pages/RegisterPage";

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/reset-password/:token",
        element: <ResetPasswordPage />,
      },
      {
        path: "/forgot-password",
        element: <ForgotPasswordPage />,
      },
      {
        path: "/register",
        element: <RegisterPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <NonAdminRoute />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                path: "/",
                element: <Navigate to="/news-feed" replace />,
              },
              {
                path: "/profile/:userId",
                element: <ProfilePage />,
              },
              {
                path: "/news-feed",
                element: <NewFeedPage />,
              },
              {
                path: "/news-feed/:postId",
                element: <PostDetailPage />,
              },
              {
                path: "/saved",
                element: <SavedPostsPage />,
              },
              {
                path: "/stats",
                element: <Navigate to="/saved" replace />,
              },
              {
                path: "/search",
                element: <SearchPage />,
              },
              {
                path: "/messages",
                element: <ChatLayout />,
                children: [
                  {
                    index: true,
                    element: <ChatEmptyPage />,
                  },
                  {
                    path: ":conversationId",
                    element: <ChatConversationPage />,
                  },
                ],
              },
              {
                path: "/groups",
                element: <GroupListPage />,
              },
              {
                path: "/groups/:groupId",
                element: <GroupDetailLayout />,
                children: [
                  {
                    index: true,
                    element: <GroupFeedPage />,
                  },

                  {
                    path: "members",
                    element: <GroupMembersLayout />,
                    children: [
                      {
                        index: true,
                        element: <GroupMembersPage />,
                      },
                      {
                        path: "requests",
                        element: <GroupJoinRequestsPage />,
                      },
                    ],
                  },

                  {
                    path: "posts/:postId",
                    element: <PostDetailInGroupPage />,
                  },

                  {
                    path: "media",
                    element: <GroupMediaPage />,
                  },

                  {
                    path: "files",
                    element: <GroupFilesPage />,
                  },

                  {
                    path: "setting",
                    element: <GroupSettingPage />,
                  },

                  {
                    path: "review",
                    element: <GroupPostReviewPage />,
                  },
                ],
              },
            ],
          },
          {
            element: <WorkLayout />,
            children: [
              {
                path: "/work",
                element: <WorkHomePage />,
              },
              {
                element: <RoleRoute allow={["DIRECTOR"]} />,
                children: [
                  {
                    path: "/work/overview/:section",
                    element: <OrgOverviewDetailPage />,
                  },
                  {
                    path: "/work/departments",
                    element: <DepartmentsManagePage />,
                  },
                  {
                    path: "/work/departments/kpi",
                    element: <DepartmentKpiOverviewPage />,
                  },
                  {
                    path: "/work/departments/:departmentId",
                    element: <DirectorDepartmentLayout />,
                    children: [
                      { index: true, element: <DepartmentDashboardPage /> },
                      { path: "members", element: <DepartmentMembersPage /> },
                      { path: "tasks", element: <DepartmentTasksPage /> },
                      { path: "kpi", element: <DepartmentKpiPage /> },
                      { path: "member-kpi", element: <KpiPage /> },
                    ],
                  },
                ],
              },
              {
                element: <RoleRoute allow={["EMPLOYEE"]} />,
                children: [
                  {
                    path: "/work/my-department",
                    element: <MyDepartmentPage view="members" />,
                  },
                  {
                    path: "/work/my-department/tasks",
                    element: <MyDepartmentPage view="tasks" />,
                  },
                ],
              },
              {
                element: <RoleRoute allow={["DIRECTOR", "MANAGER"]} />,
                children: [
                  {
                    path: "/work/tasks",
                    element: <TaskLookupPage />,
                  },
                ],
              },
              {
                element: <RoleRoute allow={["DIRECTOR"]} />,
                children: [
                  {
                    path: "/work/holidays",
                    element: <HolidaysPage />,
                  },
                ],
              },
              {
                path: "/work/mine",
                element: <MyWorkPage />,
              },
              {
                path: "/work/kpi",
                element: <KpiPage />,
              },
              {
                element: <RoleRoute allow={["MANAGER"]} />,
                children: [
                  {
                    path: "/work/department",
                    element: <DepartmentDashboardPage />,
                  },
                  {
                    path: "/work/department/members",
                    element: <DepartmentMembersPage />,
                  },
                  {
                    path: "/work/department/tasks",
                    element: <DepartmentTasksPage />,
                  },
                  {
                    path: "/work/department/kpi",
                    element: <DepartmentKpiPage />,
                  },
                  {
                    path: "/work/department/member-kpi",
                    element: <KpiPage />,
                  },
                ],
              },
              {
                path: "/projects",
                element: <ProjectListPage />,
              },
              {
                path: "/projects/:projectId",
                element: <ProjectDetailPage />,
              },
            ],
          },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          {
            element: <AdminLayout />,
            path: "/admin",
            children: [
              { index: true, element: <AdminDashboardPage /> },
              { path: "users", element: <AdminUsersPage /> },
              { path: "posts", element: <AdminPostsPage /> },
              { path: "pending-posts", element: <AdminPendingPostsPage /> },
              { path: "comments", element: <AdminCommentsPage /> },
              { path: "audit-logs", element: <AdminAuditLogsPage /> },
              { path: "posts/:postId", element: <AdminPostDetailPage /> },
              { path: "groups", element: <AdminGroupsPage /> },
              { path: "groups/:groupId", element: <AdminGroupDetailPage /> },
              {
                path: "project-templates",
                element: <ProjectTemplateListPage />,
              },
              {
                path: "project-templates/:templateId",
                element: <ProjectTemplateDetailPage />,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
]);
