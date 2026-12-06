'use client';

import * as React from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import {
  composeRenderProps,
  Tab as RACTab,
  TabList as RACTabList,
  TabPanel as RACTabPanel,
  Tabs as RACTabs,
  TabListProps,
  TabPanelProps,
  TabProps,
  TabsProps,
} from 'react-aria-components';

import { toggleButtonVariants } from './ToggleButton';
import { focusRing, wrapTextChildren } from '../lib/utils';
import { toggleButtonGroupVariants } from './ToggleButtonGroup';

type TabsVariantProps = {
  variant?: VariantProps<typeof toggleButtonGroupVariants>['variant'];
  size?: VariantProps<typeof toggleButtonGroupVariants>['size'];
};

const TabsListContext = React.createContext<TabsVariantProps>({
  variant: 'default',
  size: 'default',
});

const tabsStyles = tv({
  base: 'flex gap-3',
  variants: {
    orientation: {
      horizontal: 'flex-col',
      vertical: 'flex-row',
    },
  },
});

function Tabs(props: TabsProps) {
  return (
    <RACTabs
      data-slot="tabs"
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        tabsStyles({ ...renderProps, className }),
      )}
    />
  );
}

const tabListStyles = tv({
  extend: toggleButtonGroupVariants,
  variants: {
    orientation: {
      horizontal: 'flex-row',
      vertical: 'flex-col items-start',
    },
  },
});

export interface TabsListProps<T extends object>
  extends TabListProps<T>, TabsVariantProps {}

function TabsList<T extends object>({
  className,
  size = 'default',
  variant = 'default',
  ...props
}: TabsListProps<T>) {
  const contextValue = React.useMemo(
    () => ({ variant, size }),
    [variant, size],
  );
  return (
    <TabsListContext.Provider value={contextValue}>
      <RACTabList
        data-slot="tabs-list"
        data-variant={variant}
        data-size={size}
        {...props}
        className={composeRenderProps(className, (cls, renderProps) =>
          tabListStyles({ ...renderProps, variant, size, className: cls }),
        )}
      />
    </TabsListContext.Provider>
  );
}

export interface TabsTriggerProps extends TabProps, TabsVariantProps {}

function TabsTrigger({
  children,
  className,
  size,
  variant,
  ...props
}: TabsTriggerProps) {
  const context = React.useContext(TabsListContext);
  const finalVariant = variant ?? context.variant;
  const finalSize = size ?? context.size;

  return (
    <RACTab
      data-slot="tabs-trigger"
      data-variant={finalVariant}
      data-size={finalSize}
      {...props}
      className={composeRenderProps(className, (cls, renderProps) =>
        toggleButtonVariants({
          ...renderProps,
          variant: finalVariant,
          size: finalSize,
          className: cls,
        }),
      )}
    >
      {composeRenderProps(children, (children) => (
        <>{wrapTextChildren(children)}</>
      ))}
    </RACTab>
  );
}

const tabPanelStyles = tv({
  extend: focusRing,
  base: 'flex-1 outline-none',
});

function TabPanel(props: TabPanelProps) {
  return (
    <RACTabPanel
      data-slot="tabs-content"
      {...props}
      className={composeRenderProps(props.className, (className, renderProps) =>
        tabPanelStyles({ ...renderProps, className }),
      )}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabPanel };
export { TabPanel as TabsContent };
