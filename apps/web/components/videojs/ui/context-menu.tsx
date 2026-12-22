'use client';

import '../styles/themes/neutral.css';
import '../styles/base.css';
import '../styles/audio/theme.css';
import '../styles/video/captions.css';
import '../styles/video/theme.css';
import { muteText, pauseText, playText } from '@videojs/core/i18n/text/buttons';
import { showText as showControlsText } from '@videojs/core/i18n/text/controls';
import { loopText } from '@videojs/core/i18n/text/menu';
import { fullscreenText, pipText } from '@videojs/core/i18n/text/status';
import { ContextMenu as ContextMenuPrimitive } from '@videojs/react';
import { Text as TextPrimitive } from '@videojs/react';
import {
  PlayButton,
  MuteButton,
  LoopButton,
  PiPButton,
  FullscreenButton,
  ShowControlsButton,
  VideoJsVersion,
} from '@videojs/react';
import {
  PlayIcon as PlayIconPrimitive,
  PauseIcon as PauseIconPrimitive,
  VolumeOffIcon as VolumeOffIconPrimitive,
  CheckIcon as CheckIconPrimitive,
  LoopIcon as LoopIconPrimitive,
  PipEnterIcon as PipEnterIconPrimitive,
  FullscreenEnterIcon as FullscreenEnterIconPrimitive,
  ControlsIcon as ControlsIconPrimitive,
  MinusIcon as MinusIconPrimitive,
} from '@videojs/react/icons/neutral';
import type { ClassValue } from 'cn';

import { cn, resolveClassName } from '@/lib/resolve-class-name';

/** Where the about item links, tagged so videojs.org can tell visits from the player apart. */
const ABOUT_URL = 'https://videojs.org/?utm_source=player&utm_medium=context-menu&utm_campaign=vjs10';

export interface ContextMenuProps extends Omit<ContextMenuPrimitive.RootProps, 'children'> {
  className?: ClassValue;

  children?: ContextMenuPrimitive.ContentProps['children'];
}

export function ContextMenu({ children, className, ...props }: ContextMenuProps) {
  return (
    <ContextMenuPrimitive.Root {...props}>
      <ContextMenuPrimitive.Popup
        keepMounted
        className={(state) =>
          cn(
            'm-0 overflow-visible border-0 text-inherit',
            'media-transitioning:opacity-0 media-transitioning:blur-media-hidden-popup media-transitioning:scale-media-hidden-popup',
            'data-starting-style:transform-[translate(var(--media-popup-translate-x-distance,0),var(--media-popup-translate-y-distance,0))]',
            'data-ending-style:transform-none',
            'data-[side=top]:origin-bottom data-[side=bottom]:origin-top data-[side=left]:origin-right data-[side=right]:origin-left',
            'data-[side=top]:[--media-popup-translate-y-distance:var(--media-popup-translate-distance)]',
            'data-[side=bottom]:[--media-popup-translate-y-distance:calc(var(--media-popup-translate-distance)*-1)]',
            'data-[side=left]:[--media-popup-translate-x-distance:var(--media-popup-translate-distance)]',
            'data-[side=right]:[--media-popup-translate-x-distance:calc(var(--media-popup-translate-distance)*-1)]',
            'data-starting-style:filter-none',
            'bg-media-popover text-media-popover-foreground surface-media after:surface-media-inset',
            'after:hidden',
            'm-0 min-w-44 max-w-(--media-menu-available-width) overflow-hidden! rounded-media-popup border-0 p-1 [--media-popup-side-offset:var(--media-popover-side-offset)]',
            'max-h-[min(var(--media-menu-available-height,--spacing(56)),--spacing(56))] overscroll-none',
            'h-(--media-menu-height) w-(--media-menu-width)',
            'transition-media-popup media-transitioning:transition-media-popup',
            '[--media-popover:var(--media-context-menu)]',
            '[--media-popover-foreground:var(--media-context-menu-foreground)]',
            '[--media-muted-foreground:var(--media-context-menu-muted-foreground)]',
            '[--media-accent:var(--media-accent-color,var(--media-context-menu-highlight))]',
            '[--media-accent-foreground:var(--media-accent-text-color,var(--media-context-menu-foreground))]',
            'supports-[color:contrast-color(red)]:[--media-accent-foreground:var(--media-accent-text-color,contrast-color(var(--media-accent-color,var(--media-context-menu-solid))))]',
            '[--media-border:var(--media-context-menu-border)]',
            '[--media-backdrop-filter-surface:var(--media-context-menu-backdrop)]',
            '[--media-shadow-surface:var(--media-context-menu-shadow)]',
            'after:hidden!',
            'data-ending-style:duration-media-slow data-ending-style:ease-in-out',
            'origin-(--media-context-menu-transform-origin)',
            'min-w-52',
            'max-h-(--media-menu-available-height)!',
            resolveClassName(className, state)
          )
        }
      >
        <ContextMenuPrimitive.Content
          className={cn(
            '[anchor-scope:--media-menu-item-highlight-anchor]',
            'media-anchored:before:anchor-media-highlight',
            'media-transitioning:before:hidden',
            'media-transitioning:[&_*]:before:hidden',
            'media-anchored:has-data-[highlighted=]:before:duration-0',
            'not-data-submenu:flex not-data-submenu:flex-col not-data-submenu:gap-0.5',
            'not-data-submenu:data-child-open:blur-media-hidden',
            'not-data-submenu:data-child-open:before:hidden',
            'data-submenu:media-transitioning:pointer-events-none data-submenu:media-transitioning:overflow-hidden',
            'data-submenu:media-transitioning:blur-media-hidden',
            'absolute overflow-auto overscroll-none outline-hidden',
            'transition-[translate,filter] duration-media-menu ease-out',
            'not-data-submenu:inset-x-1 not-data-submenu:top-1',
            'not-data-submenu:max-h-[calc(min(var(--media-menu-available-height,--spacing(56)),--spacing(56))-(--spacing(2)))]',
            'not-data-submenu:data-child-open:-translate-x-full',
            'not-data-submenu:data-child-open:rtl:translate-x-full',
            'data-submenu:inset-x-0 data-submenu:top-0 data-submenu:z-10 data-submenu:max-h-[inherit] data-submenu:p-1',
            'data-submenu:media-transitioning:translate-x-full data-submenu:media-transitioning:rtl:-translate-x-full',
            'not-data-submenu:gap-0!',
            'not-data-submenu:max-h-[calc(var(--media-menu-available-height)-(--spacing(2)))]!'
          )}
        >
          <PlayButton
            role="menuitem"
            className={cn(
              'group/menu-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <PlayIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit',
                'not-group-data-paused/menu-item:hidden'
              )}
            />
            <PauseIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit',
                'group-data-paused/menu-item:hidden'
              )}
            />
            <TextPrimitive className={'not-group-data-paused/menu-item:hidden'} token={playText.key}>
              {playText.text}
            </TextPrimitive>
            <TextPrimitive className={'group-data-paused/menu-item:hidden'} token={pauseText.key}>
              {pauseText.text}
            </TextPrimitive>
          </PlayButton>
          <ContextMenuPrimitive.Separator
            className={cn(
              'my-1 block border-b border-media-border media-high-contrast:border-media-foreground/25',
              'shadow-none!'
            )}
          />
          <MuteButton
            role="menuitemcheckbox"
            className={cn(
              'group/menu-checkbox-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <VolumeOffIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit'
              )}
            />
            <TextPrimitive token={muteText.key}>{muteText.text}</TextPrimitive>
            <ContextMenuPrimitive.ItemIndicator
              forceMount
              className={'ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-checkbox-item:opacity-100'}
            >
              <CheckIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit'
                )}
              />
            </ContextMenuPrimitive.ItemIndicator>
          </MuteButton>
          <LoopButton
            role="menuitemcheckbox"
            className={cn(
              'group/menu-checkbox-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <LoopIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit'
              )}
            />
            <TextPrimitive token={loopText.key}>{loopText.text}</TextPrimitive>
            <ContextMenuPrimitive.ItemIndicator
              forceMount
              className={'ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-checkbox-item:opacity-100'}
            >
              <CheckIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit'
                )}
              />
            </ContextMenuPrimitive.ItemIndicator>
          </LoopButton>
          <PiPButton
            role="menuitemcheckbox"
            className={cn(
              'group/menu-checkbox-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <PipEnterIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit'
              )}
            />
            <TextPrimitive token={pipText.key}>{pipText.text}</TextPrimitive>
            <ContextMenuPrimitive.ItemIndicator
              forceMount
              className={'ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-checkbox-item:opacity-100'}
            >
              <CheckIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit'
                )}
              />
            </ContextMenuPrimitive.ItemIndicator>
          </PiPButton>
          <FullscreenButton
            role="menuitemcheckbox"
            className={cn(
              'group/menu-checkbox-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <FullscreenEnterIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit'
              )}
            />
            <TextPrimitive token={fullscreenText.key}>{fullscreenText.text}</TextPrimitive>
            <ContextMenuPrimitive.ItemIndicator
              forceMount
              className={'ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-checkbox-item:opacity-100'}
            >
              <CheckIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit'
                )}
              />
            </ContextMenuPrimitive.ItemIndicator>
          </FullscreenButton>
          {/* Mixed while the skin hides the controls until playback starts; selecting it shows them now. */}
          <ShowControlsButton
            role="menuitemcheckbox"
            className={cn(
              'group/menu-checkbox-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!'
            )}
          >
            <ControlsIconPrimitive
              className={cn(
                'size-media-icon shrink-0 text-media-muted-foreground',
                'group-media-highlighted/menu-item:text-inherit group-media-highlighted/menu-checkbox-item:text-inherit'
              )}
            />
            <TextPrimitive token={showControlsText.key}>{showControlsText.text}</TextPrimitive>
            <ContextMenuPrimitive.ItemIndicator
              forceMount
              className={cn(
                'ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-checkbox-item:opacity-100',
                'group-aria-[checked=mixed]/menu-checkbox-item:opacity-100'
              )}
            >
              <CheckIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit',
                  'group-aria-[checked=mixed]/menu-checkbox-item:hidden'
                )}
              />
              <MinusIconPrimitive
                className={cn(
                  'shrink-0 drop-shadow-media-icon text-media-muted-foreground',
                  'size-media-icon',
                  'group-media-highlighted/menu-checkbox-item:text-inherit',
                  'not-group-aria-[checked=mixed]/menu-checkbox-item:hidden'
                )}
              />
            </ContextMenuPrimitive.ItemIndicator>
          </ShowControlsButton>
          {children}
          <ContextMenuPrimitive.Separator
            className={cn(
              'my-1 block border-b border-media-border media-high-contrast:border-media-foreground/25',
              'shadow-none!'
            )}
          />
          <a
            href={ABOUT_URL}
            target="_blank"
            rel="noopener"
            role="menuitem"
            className={cn(
              'group/menu-item',
              'relative flex cursor-pointer select-none items-center gap-1.5 rounded-media-menu-item px-2 py-1.5 text-start whitespace-nowrap',
              'focus-ring-media',
              'media-highlighted:highlight-media',
              'focus-visible:outline-media-ring focus-visible:outline-offset-2',
              'text-shadow-media',
              'transition-[background-color,color] duration-media-fast ease-in-out',
              'media-anchored:duration-media-instant media-anchored:media-highlighted:duration-media-slow',
              'justify-between tabular-nums text-inherit',
              'data-[availability=unavailable]:hidden data-[availability=unsupported]:hidden',
              'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
              'media-anchored:data-highlighted:[anchor-name:--media-menu-item-highlight-anchor]',
              'media-anchored:media-highlighted:bg-transparent',
              'justify-start! gap-2! py-1!',
              'text-media-sm text-inherit no-underline'
            )}
          >
            <span>Video.js</span>
            <VideoJsVersion
              className={
                "ms-auto ps-4 tabular-nums text-media-muted-foreground before:content-['v'] group-media-highlighted/menu-item:text-inherit"
              }
            />
          </a>
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Popup>
    </ContextMenuPrimitive.Root>
  );
}
