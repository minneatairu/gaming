'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { readPreferences, volume } from '../public/episode-one/preferences';
import {
  createGamepadMenuPoller,
  createMenuAudio,
  getMenuKeyAction,
} from '../public/episode-one/menu-navigation';

export type GameMenuItem = {
  id?: string;
  label: string;
  onSelect: (button: HTMLButtonElement | null) => void;
};

export type GameMenuOptionProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children: ReactNode;
  selected?: boolean;
  buttonRef?: (node: HTMLButtonElement | null) => void;
};

export function GameMenuChevron() {
  return (
    <span className="game-menu-chevron pause-option-chevron" aria-hidden="true">
      <svg viewBox="0 0 10 14" fill="none">
        <path
          d="M2.25 2.25L7.75 7L2.25 11.75"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function GameMenuOption({
  children,
  className,
  selected = false,
  buttonRef,
  type = 'button',
  ...rest
}: GameMenuOptionProps) {
  const classes = className ? `game-menu-option ${className}` : 'game-menu-option';
  return (
    <button
      ref={buttonRef}
      type={type}
      className={classes}
      data-custom-sound="true"
      data-selected={selected ? 'true' : undefined}
      aria-current={selected ? 'true' : undefined}
      {...rest}
    >
      <GameMenuChevron />
      <span className="game-menu-label pause-option-label">{children}</span>
    </button>
  );
}

type GameMenuProps = {
  items: GameMenuItem[];
  ariaLabel: string;
  className?: string;
  id?: string;
  active?: boolean;
  defaultSelectedIndex?: number;
  orientation?: 'vertical' | 'horizontal';
  withinDialog?: boolean;
  autoFocusSelected?: boolean;
  isBlocked?: () => boolean;
};

function hasOtherOpenModalDialog(container: HTMLElement | null, withinDialog: boolean) {
  if (typeof document === 'undefined') return false;
  if (typeof document.querySelectorAll === 'function') {
    const openDialogs = document.querySelectorAll('dialog[open]');
    if (!openDialogs || openDialogs.length === 0) return false;
    if (!container) return !withinDialog;
    for (let i = 0; i < openDialogs.length; i++) {
      const dialog = openDialogs[i];
      if (!dialog.contains(container)) return true;
    }
    return false;
  }
  if (withinDialog || typeof document.querySelector !== 'function') return false;
  return Boolean(document.querySelector('dialog[open]'));
}

export default function GameMenu({
  items,
  ariaLabel,
  className,
  id,
  active = true,
  defaultSelectedIndex = 0,
  orientation = 'vertical',
  withinDialog = false,
  autoFocusSelected = false,
  isBlocked,
}: GameMenuProps) {
  const [selectedIndex, setSelectedIndex] = useState(defaultSelectedIndex);
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const activeRef = useRef(active);
  activeRef.current = active;

  const isBlockedRef = useRef(isBlocked);
  isBlockedRef.current = isBlocked;

  const horizontal = orientation === 'horizontal';
  const navRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const audioRef = useRef<ReturnType<typeof createMenuAudio> | null>(null);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = createMenuAudio(() => volume(readPreferences(), 'effects'));
    }
    return audioRef.current;
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.close();
      audioRef.current = null;
    };
  }, []);

  const checkBlocked = useCallback(() => {
    return Boolean(isBlockedRef.current?.() || hasOtherOpenModalDialog(navRef.current, withinDialog));
  }, [withinDialog]);

  const selectIndex = useCallback(
    (nextIndex: number, { sound = false, focus = false }: { sound?: boolean; focus?: boolean } = {}) => {
      const count = itemsRef.current.length;
      if (!count) return;
      const wrapped = ((nextIndex % count) + count) % count;
      const changed = wrapped !== selectedIndexRef.current;
      selectedIndexRef.current = wrapped;
      setSelectedIndex(wrapped);
      if (sound && changed) getAudio().playNavigate();
      if (focus) buttonRefs.current[wrapped]?.focus({ preventScroll: true });
    },
    [getAudio],
  );

  const confirmIndex = useCallback(
    (index: number) => {
      const item = itemsRef.current[index];
      if (!item) return;
      selectedIndexRef.current = index;
      setSelectedIndex(index);
      getAudio().playConfirm();
      item.onSelect(buttonRefs.current[index] ?? null);
    },
    [getAudio],
  );

  useEffect(() => {
    if (!active || !autoFocusSelected) return;
    buttonRefs.current[selectedIndexRef.current]?.focus({ preventScroll: true });
  }, [active, autoFocusSelected]);

  useEffect(() => {
    if (!active || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

    function handleKeyDown(event: KeyboardEvent) {
      if (!activeRef.current || checkBlocked()) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      const action = getMenuKeyAction(event, { horizontal });
      if (!action || action === 'cancel') return;
      // Let focused controls outside this menu handle their native activation.
      if (action === 'confirm' && target?.closest('button, a[href], summary, [role="button"]') &&
          !buttonRefs.current.some(button => button === target || button?.contains(target))) {
        return;
      }


      event.preventDefault();
      event.stopPropagation();

      if (action === 'prev') {
        selectIndex(selectedIndexRef.current - 1, { sound: true, focus: true });
      } else if (action === 'next') {
        selectIndex(selectedIndexRef.current + 1, { sound: true, focus: true });
      } else if (action === 'first') {
        selectIndex(0, { sound: true, focus: true });
      } else if (action === 'last') {
        selectIndex(itemsRef.current.length - 1, { sound: true, focus: true });
      } else if (action === 'confirm' && !event.repeat) {
        confirmIndex(selectedIndexRef.current);
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [active, checkBlocked, confirmIndex, horizontal, selectIndex]);

  useEffect(() => {
    if (!active) return;
    const poller = createGamepadMenuPoller({
      isActive: () => activeRef.current,
      isBlocked: checkBlocked,
      horizontal,
      onNavigate: (delta: number) => {
        selectIndex(selectedIndexRef.current + delta, { sound: true, focus: true });
      },
      onConfirm: () => {
        confirmIndex(selectedIndexRef.current);
      },
    });
    poller.start();
    return () => poller.stop();
  }, [active, checkBlocked, confirmIndex, horizontal, selectIndex]);

  return (
    <nav ref={navRef} id={id} className={className} aria-label={ariaLabel}>
      {items.map((item, index) => (
        <GameMenuOption
          key={item.id ?? item.label}
          id={item.id}
          selected={index === selectedIndex}
          buttonRef={node => {
            buttonRefs.current[index] = node;
          }}
          onPointerEnter={event => {
            if (!activeRef.current || checkBlocked()) return;
            if (event.pointerType === 'touch') return;
            selectIndex(index, { sound: true, focus: false });
          }}
          onFocus={() => {
            if (!activeRef.current || checkBlocked()) return;
            if (index !== selectedIndexRef.current) {
              selectIndex(index, { sound: false, focus: false });
            }
          }}
          onClick={event => {
            if (!activeRef.current || checkBlocked()) return;
            selectedIndexRef.current = index;
            setSelectedIndex(index);
            getAudio().playConfirm();
            item.onSelect(event?.currentTarget ?? buttonRefs.current[index] ?? null);
          }}
        >
          {item.label}
        </GameMenuOption>
      ))}
    </nav>
  );
}
