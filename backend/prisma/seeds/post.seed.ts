import {
  PrismaClient,
  PostVisibility,
  ReactionType,
  AttachmentType,
  MediaStatus,
} from "@prisma/client";

const IMAGE_ATTACHMENT = {
  fileName: "welcome.png",
  fileKey: "uploads/welcome_key.png",
  mimeType: "image/png",
  fileSize: 102455,
  attachmentType: AttachmentType.IMAGE,
  status: MediaStatus.ACTIVE,
};

const FEED_TEXT_CONTENTS = [
  "Chào mọi người, hôm nay team mình deploy feature mới lên staging rồi nhé!",
  "Có ai rảnh chiều nay review giúp mình PR #128 không ạ?",
  "Mình vừa hoàn thành khóa học nội bộ về TypeScript, recommend mọi người tham gia.",
  "Tuần sau công ty tổ chức team building tại Vũng Tàu, mn nhớ đăng ký trước ngày 25.",
  "Tip nhỏ: dùng Prisma `include` thay vì query lặp sẽ giảm N+1 đáng kể.",
  "Hôm nay cafeteria có món mới, ai thử rồi cho feedback với!",
  "Cảm ơn phòng HR đã hỗ trợ onboarding cho batch intern mới.",
  "Ai có template slide báo cáo tuần cho team IT share giúp mình với.",
  "Sáng nay standup ngắn gọn nhưng hiệu quả, keep it up team!",
  "Mình đang tìm buddy học React Query, inbox nếu cùng mục tiêu nhé.",
  "Chúc mừng sinh nhật bạn Lan ở phòng Marketing!",
  "Policy WFH tuần này: tối đa 2 ngày, nhớ sync với quản lý trước.",
  "Vừa fix xong bug production liên quan upload ảnh, cảm ơn team QA.",
  "Chia sẻ bài viết hay về soft skills cho leader trẻ.",
  "Office sẽ bảo trì điều hòa tầng 3 vào thứ Bảy, mn lưu ý.",
  "Mình recommend dùng Biome thay ESLint cho project nhỏ, nhanh lắm.",
  "Có ai đi cùng xe từ Q7 đến công ty sáng mai không?",
  "Kết quả khảo sát hài lòng nhân viên Q1 sẽ công bố cuối tuần.",
  "Hackathon nội bộ tháng sau: đăng ký nhóm trước 30/5 nhé.",
  "Hôm qua buổi workshop AWS rất bổ ích, thanks anh DevOps.",
  "Nhắc nhở: đổi mật khẩu định kỳ 90 ngày theo quy định IT.",
  "Team mình vừa đạt sprint goal, celebrate bằng trà sữa chiều nay!",
  "Tuyển thêm 2 vị trí Frontend, JD đã đăng trên intranet.",
  "Ai dùng VS Code extension Prisma chưa? Cực tiện cho schema.",
  "Lịch nghỉ lễ sắp tới đã cập nhật trên portal, check giúp nhau.",
  "Chia sẻ case study migrate MySQL sang Prisma 7 cho dự án mới.",
  "Mình cần feedback slide thuyết trình all-hands, comment giúp nhé.",
];

const FEED_IMAGE_CONTENTS = [
  "Chào mọi người, đây là bài viết đầu tiên của tôi trên mạng xã hội nội bộ!",
  "Ảnh team sau buổi demo sprint — cảm ơn mọi người đã cố gắng!",
  "Khoảnh khắc team building tuần trước, lưu lại kỷ niệm đẹp.",
];

const GROUP_POSTS: Record<string, string[]> = {
  "Cộng đồng lập trình viên": [
    "Mọi người đang quản lý migration database thế nào? Team mình đang cân nhắc chuyển từ viết SQL tay sang Prisma Migrate.",
    "Chia sẻ checklist code review mà team Backend đang áp dụng, ai có góp ý thêm thì comment nhé.",
    "Thứ Sáu này 16h có buổi tech talk về tối ưu hiệu năng React, mọi người qua phòng họp lớn tầng 5 nhé.",
    "Có ai từng gặp deadlock khi chạy nhiều transaction song song trên MySQL chưa? Cần tư vấn chút.",
  ],
  "Kinh nghiệm làm việc & mentor": [
    "Mình lên vị trí team lead được 3 tháng, điều khó nhất là học cách giao việc thay vì tự làm hết.",
    "Ai muốn tìm mentor cho lộ trình lên senior thì đăng ký qua form của HR, hạn cuối thứ Sáu tuần này.",
    "Một thói quen giúp mình bớt quá tải: cuối ngày dành 10 phút ghi lại 3 việc quan trọng nhất cho hôm sau.",
    "Mọi người chuẩn bị buổi đánh giá hiệu suất giữa năm thế nào? Mình hơi lo phần tự đánh giá.",
  ],
  "Dự án Alpha (nội bộ)": [
    "Bản thiết kế màn hình onboarding đã chốt, team FE bắt đầu triển khai từ sprint này.",
    "Nhắc lịch demo với khách hàng vào thứ Năm 10h, mọi người cập nhật trạng thái task trước thứ Tư nhé.",
    "Đã tổng hợp các rủi ro kỹ thuật của giai đoạn 2 trong tài liệu dự án, mọi người xem và bổ sung giúp.",
    "Sprint 6 hoàn thành 92% khối lượng, cảm ơn cả team đã tăng tốc tuần vừa rồi.",
  ],
  "HR - Chính sách & phúc lợi": [
    "Chương trình khám sức khỏe định kỳ năm nay bắt đầu từ tháng 11, danh sách phòng khám đã gửi qua email.",
    "Mọi người hoàn thiện thông tin cá nhân trên hệ thống trước ngày 30 để bộ phận C&B tính lương chính xác nhé.",
    "Từ quý này công ty bổ sung một ngày nghỉ phép sinh nhật, đăng ký trên hệ thống như nghỉ phép thường.",
    "Thắc mắc về bảo hiểm sức khỏe cứ để lại bình luận, HR sẽ phản hồi trong ngày.",
  ],
  "Phòng IT - Thông báo": [
    "Hệ thống email sẽ bảo trì từ 22h đến 23h tối thứ Bảy, mọi người lưu ý sắp xếp công việc.",
    "Từ tuần sau bắt buộc bật xác thực hai lớp cho tài khoản công ty, hướng dẫn đã có trên intranet.",
    "Wi-Fi tầng 4 đã được nâng cấp, ai còn gặp tình trạng chập chờn thì báo lại IT nhé.",
    "Gần đây có email giả mạo yêu cầu đổi mật khẩu, mọi người tuyệt đối không bấm vào link lạ.",
  ],
  "Phòng Marketing - Chiến dịch": [
    "Kế hoạch chiến dịch cuối năm đã có bản nháp, mọi người góp ý về thông điệp chính trước thứ Tư.",
    "Lượt tiếp cận fanpage tháng này tăng 18%, video hậu trường là bài hiệu quả nhất.",
    "Cần 2 bạn hỗ trợ quay dựng clip giới thiệu sản phẩm vào thứ Sáu, ai rảnh đăng ký giúp mình.",
    "Bộ nhận diện thương hiệu mới đã cập nhật lên thư mục chung, từ nay dùng logo phiên bản 2.0.",
  ],
  "Sự kiện & team building": [
    "Chốt địa điểm team building năm nay là Đà Lạt, dự kiến đi vào cuối tháng sau.",
    "Ban tổ chức cần thêm tình nguyện viên cho tiệc tất niên, ai tham gia thì comment tên nhé.",
    "Ảnh sự kiện Trung thu đã tải lên album chung, mọi người vào lưu lại kỷ niệm.",
    "Mọi người bình chọn giúp chủ đề trang phục cho tiệc cuối năm trước thứ Sáu.",
  ],
  "Thể thao cuối tuần": [
    "Sáng Chủ nhật này đá bóng ở sân Mỹ Đình lúc 7h, đang cần thêm 3 người.",
    "Nhóm chạy bộ hẹn 6h sáng thứ Bảy ở công viên Thống Nhất, ai mới tham gia cứ đến nhé.",
    "Giải cầu lông nội bộ mở đăng ký đến hết tuần này, có cả nội dung đôi nam nữ.",
    "Tổng kết tháng: nhóm chạy bộ đã cùng nhau chạy được hơn 500 km!",
  ],
  "Ban lãnh đạo": [
    "Báo cáo kết quả kinh doanh quý 3 đã gửi, mời các anh chị xem trước buổi họp thứ Hai.",
    "Đề xuất điều chỉnh ngân sách đào tạo năm tới, cần chốt trước ngày 15.",
    "Kế hoạch tuyển dụng quý 4 tập trung vào khối kỹ thuật, các phòng gửi nhu cầu nhân sự giúp.",
    "Họp chiến lược năm mới dự kiến tổ chức vào tuần đầu tháng 1.",
  ],
  "Đào tạo & upskill": [
    "Khóa kỹ năng thuyết trình khai giảng thứ Ba tuần sau, còn 5 suất.",
    "Tài liệu buổi workshop Git nâng cao đã được tải lên thư viện nội bộ.",
    "Công ty hỗ trợ 50% học phí cho các chứng chỉ chuyên môn, đăng ký qua phòng Nhân sự.",
    "Mọi người muốn tháng tới có workshop về chủ đề gì? Bình luận để ban tổ chức tổng hợp.",
  ],
};

function pickUserIds(userIds: number[], index: number) {
  return userIds[index % userIds.length];
}

export async function seedPosts(prisma: PrismaClient) {
  console.log("--- Seeding Posts, Comments & Reactions ---");

  const feedTarget = 30;
  const existingFeed = await prisma.post.count({
    where: {
      groupId: null,
      content: { in: [...FEED_TEXT_CONTENTS, ...FEED_IMAGE_CONTENTS] },
    },
  });
  if (existingFeed >= feedTarget) {
    console.log("⏭️  Posts already seeded, skipping.");
    return;
  }

  const users = await prisma.user.findMany({
    where: { status: "ACTIVE", role: { not: "ADMIN" } },
    select: { id: true },
  });
  if (users.length < 3) {
    console.log("❌ Not enough users. Skipping posts.");
    return;
  }

  const userIds = users.map((u) => u.id);
  const manager = await prisma.user.findFirst({
    where: { role: "MANAGER" },
    select: { id: true },
  });

  // --- New feed: 30 posts (3 có ảnh) ---
  const imageIndices = new Set([0, 10, 20]);

  for (let i = 0; i < feedTarget; i++) {
    const hasImage = imageIndices.has(i);
    const content = hasImage
      ? FEED_IMAGE_CONTENTS[i % FEED_IMAGE_CONTENTS.length]
      : FEED_TEXT_CONTENTS[i % FEED_TEXT_CONTENTS.length];

    const post = await prisma.post.create({
      data: {
        userId: pickUserIds(userIds, i),
        content,
        visibility: PostVisibility.PUBLIC,
        groupId: null,
        ...(hasImage && {
          attachments: { create: IMAGE_ATTACHMENT },
        }),
        ...(i === 0 &&
          manager && {
            reactions: {
              create: {
                userId: manager.id,
                reactionType: ReactionType.LIKE,
              },
            },
          }),
      },
    });

    if (i === 0 && manager) {
      const parentComment = await prisma.comment.create({
        data: {
          postId: post.id,
          userId: manager.id,
          content: "Chào mừng em gia nhập đội ngũ IT nhé!",
          status: "ACTIVE",
        },
      });

      await prisma.comment.create({
        data: {
          postId: post.id,
          userId: pickUserIds(userIds, 0),
          parentCommentId: parentComment.id,
          content: "Dạ em cảm ơn sếp nhiều ạ!",
          status: "ACTIVE",
        },
      });
    }
  }

  // --- Group posts: 3–4 post / group ---
  const groups = await prisma.group.findMany({
    where: { groupName: { in: Object.keys(GROUP_POSTS) } },
    include: {
      members: { where: { status: "ACTIVE" }, select: { userId: true } },
    },
  });

  let groupPostCount = 0;
  for (const [gIndex, group] of groups.entries()) {
    const contents = GROUP_POSTS[group.groupName] ?? [];
    const postsInGroup = Math.min(3 + (gIndex % 2), contents.length);
    const memberIds =
      group.members.length > 0
        ? group.members.map((m) => m.userId)
        : userIds;

    for (let p = 0; p < postsInGroup; p++) {
      const authorId = memberIds[p % memberIds.length];

      await prisma.post.create({
        data: {
          userId: authorId,
          groupId: group.id,
          content: contents[p],
          visibility: PostVisibility.GROUP,
        },
      });
      groupPostCount++;
    }
  }

  console.log(
    `✅ Seeded ${feedTarget} feed posts (3 with images) and ${groupPostCount} group posts.`,
  );
}
