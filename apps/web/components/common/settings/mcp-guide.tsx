'use client';

import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ROUTES } from '@/constants/routes';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CopyButton, CopyField } from './copy-field';
import { MCP_URL } from './create-api-key-dialog';
import {
   EXAMPLE_PROMPTS,
   MCP_CLIENT_GUIDES,
   TOOL_GROUPS,
   TROUBLESHOOTING,
} from './mcp-guide-content';
import { SettingsCard, SettingsRow, SettingsSection, SettingsShell } from './shared';

function CodeBlock({ code }: { code: string }) {
   return (
      <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-2 pl-3">
         <pre className="min-w-0 flex-1 overflow-x-auto py-2 font-mono text-xs leading-relaxed">
            {code}
         </pre>
         <CopyButton label="đoạn mã" value={code} />
      </div>
   );
}

export default function McpGuide() {
   const { orgId } = useParams<{ orgId: string }>();

   return (
      <SettingsShell
         title="Hướng dẫn MCP"
         description="Kết nối Claude Code, Cursor và các ứng dụng AI khác để xem và cập nhật Circle bằng câu lệnh thường ngày."
      >
         <SettingsSection
            title="1. Tạo API key"
            description="Mỗi người tự tạo key riêng, mỗi thiết bị hoặc ứng dụng một key. Key chỉ hiện một lần."
            action={
               <Button size="xs" asChild>
                  <Link href={ROUTES.WORKSPACE.SETTINGS_SECURITY(orgId)}>Mở trang tạo key</Link>
               </Button>
            }
         >
            <CopyField label="Địa chỉ MCP server" value={MCP_URL} />
         </SettingsSection>

         <SettingsSection
            title="2. Kết nối ứng dụng"
            description="Thay circle_KEY_CUA_BAN bằng key bạn vừa tạo."
         >
            <Tabs defaultValue={MCP_CLIENT_GUIDES[0].id} className="gap-4">
               <TabsList className="max-w-full justify-start overflow-x-auto">
                  {MCP_CLIENT_GUIDES.map((client) => (
                     <TabsTrigger key={client.id} value={client.id}>
                        {client.name}
                     </TabsTrigger>
                  ))}
               </TabsList>
               {MCP_CLIENT_GUIDES.map((client) => (
                  <TabsContent key={client.id} value={client.id} className="min-w-0">
                     <ol className="list-decimal space-y-4 pl-5 text-sm">
                        {client.steps.map((step) => (
                           <li key={step.text} className="space-y-2">
                              <p>{step.text}</p>
                              {step.code && <CodeBlock code={step.code} />}
                           </li>
                        ))}
                     </ol>
                  </TabsContent>
               ))}
            </Tabs>
         </SettingsSection>

         <SettingsSection title="3. Thử một câu lệnh">
            <SettingsCard>
               {EXAMPLE_PROMPTS.map((prompt) => (
                  <SettingsRow
                     key={prompt}
                     title={prompt}
                     trailing={<CopyButton label={prompt} value={prompt} />}
                  />
               ))}
            </SettingsCard>
         </SettingsSection>

         <SettingsSection title="AI làm được gì">
            <SettingsCard>
               {TOOL_GROUPS.map((group) => (
                  <SettingsRow
                     key={group.name}
                     title={group.name}
                     description={group.description}
                  />
               ))}
            </SettingsCard>
         </SettingsSection>

         <SettingsSection title="Quyền và bảo mật">
            <ul className="list-disc space-y-2 pl-5 text-sm">
               <li>
                  Key có toàn bộ quyền của tài khoản bạn, kể cả xóa dữ liệu. Hãy giữ key như mật
                  khẩu.
               </li>
               <li>Không gửi key qua chat và không commit file có chứa key.</li>
               <li>Đọc kỹ yêu cầu trước khi cho phép AI xóa hoặc sửa nhiều mục cùng lúc.</li>
               <li>
                  Key không tự hết hạn. Khi lộ key hoặc đổi máy, bấm Revoke trong{' '}
                  <Link
                     href={ROUTES.WORKSPACE.SETTINGS_SECURITY(orgId)}
                     className="underline underline-offset-4"
                  >
                     Security & access
                  </Link>
                  . Key mất quyền ngay.
               </li>
            </ul>
         </SettingsSection>

         <SettingsSection title="Khi gặp lỗi">
            <SettingsCard>
               {TROUBLESHOOTING.map((item) => (
                  <SettingsRow key={item.problem} title={item.problem} description={item.fix} />
               ))}
            </SettingsCard>
         </SettingsSection>
      </SettingsShell>
   );
}
