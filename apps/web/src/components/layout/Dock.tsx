import { useState, type ComponentType } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Bell, Heart, Home, PenTool, Search, ShoppingBag, User, type LucideProps } from "lucide-react";
import { cn } from "@/lib/cn";
import { useT, type TKey } from "@/lib/i18n";
import { tick } from "@/lib/haptics";
import { useCartCount } from "@/stores/cart";

interface DockItem {
  key: string;
  label: TKey;
  icon: ComponentType<LucideProps>;
  to?: string;
  onSelect?: () => void;
  match?: (path: string) => boolean;
}

/** Liquid lens: slightly under-damped, it reads as a drop of glass gliding between targets. */
const lensSpring = { type: "spring", bounce: 0.22, duration: 0.5 } as const;

/**
 * Floating liquid-glass dock (bottom on mobile, top-centre on desktop).
 * The lens rests on the active route and follows the pointer on hover.
 * Desktop: only the active item shows its label, so hovering never resizes the bar
 * and targets stay put under the pointer. Mobile: equal-width tabs, every label visible,
 * so the bar always fits the viewport whatever the language.
 */
export function Dock({ placement, onNotifications }: { placement: "top" | "bottom"; onNotifications?: () => void }) {
  const { t } = useT();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const stacked = placement === "bottom";
  const count = useCartCount();
  const [hover, setHover] = useState<string | null>(null);

  const items: DockItem[] = [
    { key: "home", label: "nav_home", icon: Home, to: "/", match: (p) => p === "/" },
    { key: "search", label: "dock_search", icon: Search, to: "/explore", match: (p) => /^\/(explore|category|search|product|seller\/)/.test(p) },
    { key: "studio", label: "nav_studio", icon: PenTool, to: "/custom-studio", match: (p) => /^\/(custom-studio|quotations)/.test(p) },
    { key: "saved", label: "dock_saved", icon: Heart, to: "/saved", match: (p) => p.startsWith("/saved") },
    placement === "bottom"
      ? { key: "account", label: "nav_account", icon: User, to: "/account", match: (p) => /^\/(account|orders|messages|help)/.test(p) }
      : { key: "alerts", label: "notifications", icon: Bell, onSelect: onNotifications },
  ];
  const active = items.find((i) => i.match?.(pathname))?.key ?? null;
  const lensOn = hover ?? active;
  const cartActive = /^\/(cart|checkout)/.test(pathname);

  return (
    <div className={cn("flex items-center", stacked ? "w-full gap-2" : "gap-2.5")}>
      <LayoutGroup id={`dock-${placement}`}>
        <motion.nav
          layout={!reduce && !stacked}
          transition={lensSpring}
          aria-label={placement === "bottom" ? "Tabs" : "Primary"}
          onPointerLeave={() => setHover(null)}
          className={cn("liquid flex h-[3.6rem] items-center rounded-full", stacked ? "min-w-0 flex-1 p-1" : "gap-0.5 p-1.5")}
        >
          {items.map((item) => {
            const isActive = item.key === active;
            const lensHere = item.key === lensOn;
            const expanded = !stacked && isActive;
            const Icon = item.icon;
            const content = (
              <>
                {lensHere && <motion.span layoutId={`lens-${placement}`} transition={lensSpring} className="liquid-lens absolute inset-0 rounded-full" />}
                <Icon aria-hidden className={cn("relative shrink-0", stacked ? "size-5" : "size-[21px]", "transition-colors", isActive ? "text-forest" : "text-ink/75")} strokeWidth={isActive ? 2.2 : 1.8} />
                {stacked && (
                  <span className={cn("relative text-[10.5px] leading-none whitespace-nowrap max-[359px]:text-[9px]", isActive ? "font-semibold text-forest" : "font-medium text-ink/80")}>{t(item.label)}</span>
                )}
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.span
                      key="label"
                      initial={reduce ? { opacity: 0 } : { opacity: 0, width: 0, filter: "blur(4px)" }}
                      animate={reduce ? { opacity: 1 } : { opacity: 1, width: "auto", filter: "blur(0px)" }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, width: 0, filter: "blur(4px)", transition: { duration: 0.16 } }}
                      transition={lensSpring}
                      className="relative overflow-hidden text-[13.5px] font-semibold whitespace-nowrap text-forest"
                    >
                      <span className="pl-1.5">{t(item.label)}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
                {!expanded && !stacked && <span className="sr-only">{t(item.label)}</span>}
              </>
            );
            const cls = cn(
              "relative flex h-full min-w-11 items-center justify-center rounded-full outline-offset-2 transition-transform duration-150 active:scale-[0.92]",
              stacked ? "w-full flex-col gap-1" : "px-3",
            );
            const wrap = cn("h-full", stacked && "min-w-0 flex-1");
            const title = expanded || stacked ? undefined : t(item.label);
            const events = {
              onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setHover(item.key),
              // Keyboard focus only: focus restored after a click or a closed sheet must not strand the lens.
              onFocus: (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && setHover(item.key),
              onBlur: () => setHover(null),
            };
            return item.to ? (
              <motion.div key={item.key} layout={!reduce && !stacked} transition={lensSpring} className={wrap}>
                <Link to={item.to} title={title} aria-current={isActive ? "page" : undefined} className={cls} onClick={() => tick(6)} {...events}>
                  {content}
                </Link>
              </motion.div>
            ) : (
              <motion.div key={item.key} layout={!reduce && !stacked} transition={lensSpring} className={wrap}>
                <button type="button" title={title} className={cls} onClick={item.onSelect} {...events}>
                  {content}
                </button>
              </motion.div>
            );
          })}
        </motion.nav>
      </LayoutGroup>

      <button
        type="button"
        onClick={() => {
          tick(6);
          nav("/cart");
        }}
        aria-label={`${t("nav_cart")}${count ? ` (${count})` : ""}`}
        aria-current={cartActive ? "page" : undefined}
        className="liquid relative flex size-[3.6rem] shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-[0.92]"
      >
        {cartActive && <span className="liquid-lens absolute inset-1.5 rounded-full" />}
        <ShoppingBag aria-hidden className={cn("relative size-[22px]", cartActive ? "text-forest" : "text-ink/80")} strokeWidth={cartActive ? 2.2 : 1.8} />
        <AnimatePresence>
          {count > 0 && (
            <motion.span
              key={count}
              initial={reduce ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.55, duration: 0.45 }}
              className="tabular absolute -top-0.5 -right-0.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-forest px-1.5 text-[11px] font-bold text-white ring-2 ring-white/80"
            >
              {count > 99 ? "99+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
