import type { SessionUser } from "@/server/auth/session";
import type { GmailConnection } from "@/server/services/gmail-connection";
import { CommandPalette } from "./command-palette";
import { GmailStatus } from "./gmail-status";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { NotificationCenter } from "./notification-center";
import { UserMenu } from "./user-menu";

export function AppHeader({
  user,
  reviewCount,
  unreadNotifications,
  gmail,
  gmailAvailable,
}: {
  user: SessionUser;
  reviewCount: number;
  unreadNotifications: number;
  gmail: GmailConnection | null;
  gmailAvailable: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="group/header mx-auto flex h-13 max-w-[96rem] items-center px-4 md:px-6">
        <Logo className="mr-3 lg:mr-5" />
        <MainNav reviewCount={reviewCount} />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1">
          {gmailAvailable && (
            <GmailStatus
              connection={
                gmail && {
                  status: gmail.status,
                  connectedAt: gmail.connectedAt,
                  lastSyncedAt: gmail.lastSyncedAt,
                }
              }
              isDemo={user.isDemo}
            />
          )}
          <CommandPalette />
          <NotificationCenter unreadCount={unreadNotifications} />
          <UserMenu
            user={{ name: user.name, email: user.email, isDemo: user.isDemo }}
          />
        </div>
      </div>
    </header>
  );
}
