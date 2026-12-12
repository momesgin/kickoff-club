'use client';

import { useId } from 'react';

import { Icon } from '../Icon/Icon.tsx';
import { SegmentedControl } from '../SegmentedControl/SegmentedControl.tsx';
import { PlainLink } from '../shared/link.tsx';
import { Switch } from '../Switch/Switch.tsx';
import styles from './SettingsRow.module.css';

import type { SegmentOption } from '../SegmentedControl/SegmentedControl.tsx';
import type { LinkComponent } from '../shared/link.tsx';
import type { ReactNode } from 'react';

interface CommonProps {
  label: string;
  /** A line under the label that explains the setting or shows its value. */
  hint?: string;
  className?: string;
}

/** Penpot `Control=switch`: on or off, applies at once. */
export interface SwitchSettingsRowProps extends CommonProps {
  control: 'switch';
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Penpot `Control=value`: the current value, tapping opens its own page. */
export interface ValueSettingsRowProps extends CommonProps {
  control: 'value';
  value: string;
  href: string;
  linkAs?: LinkComponent;
}

/** Penpot `Control=choice`: a few options in a segmented control under the text. */
export interface ChoiceSettingsRowProps<Value extends string = string> extends CommonProps {
  control: 'choice';
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

/** Penpot `Control=none`: read-only, e.g. how you signed in. */
export interface PlainSettingsRowProps extends CommonProps {
  control?: 'none';
  /** Shown before the text, e.g. a pool's logo. Decoration: the label still names the row. */
  leading?: ReactNode;
}

export type SettingsRowProps<Value extends string = string> =
  | SwitchSettingsRowProps
  | ValueSettingsRowProps
  | ChoiceSettingsRowProps<Value>
  | PlainSettingsRowProps;

/** One setting on the profile and pool settings pages (Penpot `list / settings-row`). */
export function SettingsRow<Value extends string>(props: SettingsRowProps<Value>) {
  const hintId = useId();
  const classes = [styles.row, props.className].filter(Boolean).join(' ');
  const hint = props.hint && (
    <span id={hintId} className={styles.hint}>
      {props.hint}
    </span>
  );

  switch (props.control) {
    case 'switch':
      return (
        <Switch
          className={classes}
          label={props.label}
          description={props.hint ?? ''}
          checked={props.checked}
          onChange={(event) => {
            props.onChange(event.currentTarget.checked);
          }}
        />
      );

    case 'value': {
      const Link = props.linkAs ?? PlainLink;
      return (
        <Link href={props.href} className={[classes, styles.link].join(' ')}>
          <span className={styles.text}>
            <span className={styles.label}>{props.label}</span>
            {hint}
          </span>
          <span className={styles.value} dir="auto">
            {props.value}
          </span>
          <Icon name="chevron-right" className={styles.chevron} />
        </Link>
      );
    }

    case 'choice':
      return (
        <div className={[classes, styles.stacked].join(' ')}>
          {/* The legend names the group for screen readers; this copy is what sighted users see. */}
          <span className={styles.text} aria-hidden="true">
            <span className={styles.label}>{props.label}</span>
            {props.hint && <span className={styles.hint}>{props.hint}</span>}
          </span>
          <SegmentedControl
            legend={props.hint ? `${props.label}. ${props.hint}` : props.label}
            options={props.options}
            value={props.value}
            onChange={props.onChange}
          />
        </div>
      );

    default:
      return (
        <div className={classes}>
          {props.leading !== undefined && (
            <span className={styles.leading} aria-hidden="true">
              {props.leading}
            </span>
          )}
          <span className={styles.text}>
            <span className={styles.label}>{props.label}</span>
            {hint}
          </span>
        </div>
      );
  }
}
