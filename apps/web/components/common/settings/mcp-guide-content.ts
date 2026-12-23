import { MCP_URL } from './create-api-key-dialog';

interface ClientStep {
   text: string;
   code?: string;
}

interface McpClientGuide {
   id: string;
   name: string;
   steps: ClientStep[];
}

/** Stands in for the member's own key; the guide never shows a real one. */
const KEY_PLACEHOLDER = 'circle_KEY_CUA_BAN';

const json = (value: unknown) => JSON.stringify(value, null, 2);

export const MCP_CLIENT_GUIDES: McpClientGuide[] = [
   {
      id: 'claude-code',
      name: 'Claude Code',
      steps: [
         {
            text: 'Chạy lệnh này trong terminal. --scope user giúp dùng được ở mọi thư mục.',
            code: `claude mcp add --scope user --transport http circle ${MCP_URL} \\\n  --header "Authorization: Bearer ${KEY_PLACEHOLDER}"`,
         },
         {
            text: 'Kiểm tra kết nối. Dòng circle phải báo Connected.',
            code: 'claude mcp list',
         },
         { text: 'Mở lại Claude Code để nhận các tool mới.' },
      ],
   },
   {
      id: 'cursor',
      name: 'Cursor',
      steps: [
         {
            text: 'Thêm đoạn này vào ~/.cursor/mcp.json. Nếu file đã có server khác, chỉ thêm mục circle vào mcpServers.',
            code: json({
               mcpServers: {
                  circle: {
                     url: MCP_URL,
                     headers: { Authorization: `Bearer ${KEY_PLACEHOLDER}` },
                  },
               },
            }),
         },
         { text: 'Mở phần MCP trong Settings của Cursor và kiểm tra circle đã bật.' },
      ],
   },
   {
      id: 'vscode',
      name: 'VS Code',
      steps: [
         {
            text: 'Tạo file .vscode/mcp.json trong dự án. File này không chứa key nên có thể commit.',
            code: json({
               inputs: [
                  {
                     type: 'promptString',
                     id: 'circle-api-key',
                     description: 'Circle API key',
                     password: true,
                  },
               ],
               servers: {
                  circle: {
                     type: 'http',
                     url: MCP_URL,
                     headers: { Authorization: 'Bearer ${input:circle-api-key}' },
                  },
               },
            }),
         },
         { text: 'Khởi động server circle. VS Code hỏi key ở lần đầu và lưu lại an toàn.' },
      ],
   },
   {
      id: 'codex',
      name: 'Codex',
      steps: [
         {
            text: 'Thêm đoạn này vào ~/.codex/config.toml.',
            code: `[mcp_servers.circle]\nurl = "${MCP_URL}"\nbearer_token_env_var = "CIRCLE_API_KEY"`,
         },
         {
            text: 'Đặt key vào biến môi trường trước khi mở Codex.',
            code: `export CIRCLE_API_KEY="${KEY_PLACEHOLDER}"`,
         },
      ],
   },
];

export const EXAMPLE_PROMPTS = [
   'Liệt kê các project trong Circle và trạng thái của từng project.',
   'Tạo issue "Sửa lỗi đăng nhập" cho team Engineering, ưu tiên cao.',
   'Tóm tắt các issue chưa xong trong project Website.',
   'Thêm bình luận vào issue ENG-12: đã sửa, chờ kiểm tra.',
];

export const TOOL_GROUPS = [
   { name: 'Issue', description: 'Xem, tạo, sửa, xóa, khôi phục, bình luận, liên kết' },
   { name: 'Project', description: 'Xem, tạo, sửa, xóa, thành viên, cập nhật, milestone' },
   { name: 'Cycle', description: 'Xem, tạo, sửa, xóa, bắt đầu, lịch sử' },
   { name: 'Initiative', description: 'Xem, tạo, sửa, xóa, cập nhật' },
   { name: 'Label và view', description: 'Xem, tạo, sửa, xóa' },
   { name: 'Team và member', description: 'Xem, tạo, sửa, quản lý thành viên, xóa team' },
   { name: 'Workspace', description: 'Xem, tạo, tham gia, tạo mã mời' },
];

export const TROUBLESHOOTING = [
   {
      problem: 'Lỗi 401 hoặc “A valid Circle API key is required”',
      fix: 'Key sai, thiếu hoặc đã bị thu hồi. Kiểm tra header có đủ chữ Bearer, một dấu cách rồi mới đến key. Nếu vẫn lỗi, tạo key mới.',
   },
   {
      problem: 'Đã kết nối nhưng không thấy tool của Circle',
      fix: 'Đóng rồi mở lại ứng dụng. Với Claude Code, gõ /mcp để xem trạng thái.',
   },
   {
      problem: 'Không thấy workspace hoặc project cần tìm',
      fix: 'AI chỉ thấy những gì tài khoản của bạn thấy. Kiểm tra bạn đã tham gia workspace đó trên web chưa.',
   },
   {
      problem: 'Ứng dụng yêu cầu đăng nhập OAuth',
      fix: 'Circle chỉ hỗ trợ API key. Hãy dùng ứng dụng cho phép tự đặt header Authorization.',
   },
];
