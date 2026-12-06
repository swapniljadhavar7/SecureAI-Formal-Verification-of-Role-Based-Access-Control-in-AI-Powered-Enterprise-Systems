"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Bell } from "lucide-react";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

export type NotificationItem = {
  id: string;
  message: string;
  linkUrl: string | null;
  read: boolean;
  createdAt: string;
};

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function NotificationBell({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const unreadCount = notifications.filter((n) => !n.read).length;

  function handleSelect(notification: NotificationItem) {
    startTransition(async () => {
      if (!notification.read) {
        await markNotificationRead(notification.id);
      }
      if (notification.linkUrl) {
        router.push(notification.linkUrl);
      }
    });
  }

  return (
    <Popover>
      {/* Named for screen readers: an icon-only button was announced as just "button". */}
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          />
        }
      >
        <span className="relative inline-flex">
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex size-4 origin-center animate-in items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground zoom-in-50 duration-300">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <PopoverHeader className="flex-row items-center justify-between">
          <PopoverTitle>Notifications</PopoverTitle>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => startTransition(() => markAllNotificationsRead())}
            >
              Mark all read
            </Button>
          )}
        </PopoverHeader>
        <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">
              No notifications yet.
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleSelect(n)}
                className="flex flex-col items-start gap-0.5 rounded-md p-2 text-left text-sm hover:bg-muted"
              >
                <span className="flex w-full items-start gap-2">
                  {!n.read && (
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                  <span className={n.read ? "text-muted-foreground" : ""}>
                    {n.message}
                  </span>
                </span>
                <span className="pl-3.5 text-xs text-muted-foreground">
                  {timeAgo(n.createdAt)}
                </span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
