'use client';

import type {ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {NavIcon} from '@astryxdesign/core/NavIcon';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {
  BoltIcon,
  BookOpenIcon,
  CakeIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  CheckCircleIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  NewspaperIcon,
  SunIcon,
} from '@heroicons/react/24/outline';
import {
  BoltIcon as BoltSolid,
  CakeIcon as CakeSolid,
  CalendarDaysIcon as CalendarDaysSolid,
  ChartBarIcon as ChartBarSolid,
  CheckCircleIcon as CheckCircleSolid,
  Cog6ToothIcon as CogSolid,
  EnvelopeIcon as EnvelopeSolid,
  NewspaperIcon as NewspaperSolid,
  SunIcon as SunSolid,
} from '@heroicons/react/24/solid';
import {APP_NAME} from '@/lib/config';

const DESTINATIONS = [
  {href: '/', label: 'Today', icon: SunIcon, selectedIcon: SunSolid},
  {
    href: '/agenda',
    label: 'Agenda',
    icon: CalendarDaysIcon,
    selectedIcon: CalendarDaysSolid,
  },
  {
    href: '/tasks',
    label: 'Tasks',
    icon: CheckCircleIcon,
    selectedIcon: CheckCircleSolid,
  },
  {href: '/mail', label: 'Mail', icon: EnvelopeIcon, selectedIcon: EnvelopeSolid},
  {href: '/training', label: 'Training', icon: BoltIcon, selectedIcon: BoltSolid},
  {href: '/food', label: 'Food', icon: CakeIcon, selectedIcon: CakeSolid},
  {
    href: '/markets',
    label: 'Markets',
    icon: ChartBarIcon,
    selectedIcon: ChartBarSolid,
  },
  {href: '/news', label: 'News', icon: NewspaperIcon, selectedIcon: NewspaperSolid},
];

export function Shell({
  unreadCount,
  children,
}: {
  unreadCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const isCurrent = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <AppShell
      contentPadding={0}
      sideNav={
        <SideNav
          collapsible
          header={
            <SideNavHeading
              heading={APP_NAME}
              headingHref="/"
              icon={<NavIcon icon={<Icon icon={BookOpenIcon} size="sm" />} />}
            />
          }
          footer={
            <SideNavSection title="App" isHeaderHidden>
              <SideNavItem
                label="Settings"
                href="/settings"
                icon={Cog6ToothIcon}
                selectedIcon={CogSolid}
                isSelected={isCurrent('/settings')}
              />
            </SideNavSection>
          }>
          <SideNavSection title="Pages" isHeaderHidden>
            {DESTINATIONS.map(destination => (
              <SideNavItem
                key={destination.href}
                label={destination.label}
                href={destination.href}
                icon={destination.icon}
                selectedIcon={destination.selectedIcon}
                isSelected={isCurrent(destination.href)}
                endContent={
                  destination.href === '/mail' && unreadCount > 0 ? (
                    <Badge label={String(unreadCount)} />
                  ) : undefined
                }
              />
            ))}
          </SideNavSection>
        </SideNav>
      }>
      {children}
    </AppShell>
  );
}
