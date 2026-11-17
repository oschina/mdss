import { useState, useEffect } from "react";
import { MessageSquare, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FloatingActionButtonsProps {
  onFeedbackClick?: () => void;
  className?: string;
}

export function FloatingActionButtons({
  onFeedbackClick,
  className,
}: FloatingActionButtonsProps) {
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      className={cn(
        "fixed right-6 bottom-6 z-40 flex flex-col items-center gap-2.5 select-none",
        className
      )}
    >
      {/* 意见反馈按钮 */}
      <button
        onClick={onFeedbackClick}
        className="h-10 w-10 rounded-full bg-background border border-border shadow-md hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-all hover:scale-105"
        title="问题与意见反馈"
      >
        <MessageSquare className="w-4 h-4" />
      </button>

      {/* 回到顶部按钮 */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="h-10 w-10 rounded-full bg-background border border-border shadow-md hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-all hover:scale-105"
          title="回到顶部"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
