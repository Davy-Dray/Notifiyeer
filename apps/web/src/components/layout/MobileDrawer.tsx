import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Drawer } from "../ui/Drawer";
import { Sidebar } from "./Sidebar";

export interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileDrawer({ open, onOpenChange }: MobileDrawerProps) {
  const { pathname } = useLocation();
  const previousPathRef = useRef(pathname);

  useEffect(() => {
    if (previousPathRef.current !== pathname) {
      previousPathRef.current = pathname;
      onOpenChange(false);
    }
  }, [pathname, onOpenChange]);

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="left"
      title="Notifyeer"
      description="Companion console navigation"
      className="p-0"
    >
      <div className="-m-4 h-[calc(100%+2rem)]">
        <Sidebar showBrand={false} onNavigate={() => onOpenChange(false)} />
      </div>
    </Drawer>
  );
}
