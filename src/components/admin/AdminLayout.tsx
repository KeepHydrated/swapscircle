import React from 'react';
import MainLayout from '@/components/layout/MainLayout';
import AdminNav, { type AdminTab } from '@/components/admin/AdminNav';
import { Tabs, TabsContent } from '@/components/ui/tabs';

interface AdminLayoutProps {
  children: React.ReactNode;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
}

const AdminLayout = ({ children, activeTab, onTabChange }: AdminLayoutProps) => {
  const contentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      const content = contentRef.current;
      const target = event.target instanceof Element ? event.target : null;
      if (!content || !target || event.defaultPrevented || event.ctrlKey || event.shiftKey ||
          Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
          document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]') ||
          target.closest('[role="dialog"], [role="menu"], [role="listbox"], textarea, input, select')) return;

      const isScrollable = (element: HTMLElement) =>
        element.clientHeight > 0 && element.scrollHeight > element.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(element).overflowY);

      // Preserve native scrolling within lists and other nested scrolling panes.
      if (content.contains(target)) {
        let ancestor = target as HTMLElement;
        while (ancestor && content.contains(ancestor)) {
          if (isScrollable(ancestor)) return;
          ancestor = ancestor.parentElement;
        }
      }

      // Reports and Support can own their own scroller inside the active tab.
      const scroller = [content, ...content.querySelectorAll<HTMLElement>('*')]
        .filter(isScrollable)
        .filter((element) => element.getBoundingClientRect().height > 0)
        .sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
      if (!scroller) return;
      event.preventDefault();
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1;
      scroller.scrollTop += event.deltaY * multiplier;
    };

    document.addEventListener('wheel', handleWheel, { passive: false });
    return () => document.removeEventListener('wheel', handleWheel);
  }, [activeTab]);

  return (
  <MainLayout>
    <Tabs
      value={activeTab}
      onValueChange={(value) => onTabChange(value as AdminTab)}
      className="flex h-full min-h-0 flex-col"
    >
      <div className="mx-auto flex w-full min-h-0 max-w-6xl flex-1 flex-col gap-6 py-4 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:gap-10 md:px-6 md:py-8">
        <aside className="min-w-0 shrink-0 overflow-y-auto">
          <AdminNav />
        </aside>
        <TabsContent ref={contentRef} value={activeTab} className="mt-0 min-h-0 min-w-0 flex-1 space-y-6 overflow-y-auto">
          {children}
        </TabsContent>
      </div>
    </Tabs>
  </MainLayout>
  );
};

export default AdminLayout;
