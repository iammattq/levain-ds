/**
 * The colour of the text under a field, by size (T860). type-caption* sit in the components layer, so the colour
 * utility on the element is the one that shows: a caption-sized error has to be --color-error-fg, which reads at that
 * size, and a disabled field's caption-sized helper stays muted.
 */
import { render, screen } from '@testing-library/react';
import DateInput from '../DateInput';
import Select from '../Select';
import TagInput from '../TagInput';
import TextArea from '../TextArea';
import TextInput from '../TextInput';

const noop = () => undefined;
const ERROR = 'text-[var(--color-error)]';
const ERROR_FG = 'text-[var(--color-error-fg)]';
const MUTED = 'text-[var(--color-text-muted)]';
const DISABLED = 'text-[var(--color-text-disabled)]';

describe('error text', () => {
  test.each(['2xs', 'xs', 'sm'] as const)('TextInput, Select and DateInput at %s: --color-error-fg', size => {
    render(
      <>
        <TextInput label="A" size={size} error="text bad" />
        <Select label="B" size={size} options={[]} error="select bad" />
        <DateInput label="C" size={size} value="" onChange={noop} error="date bad" />
      </>
    );
    for (const words of ['text bad', 'select bad', 'date bad']) {
      expect(screen.getByText(words)).toHaveClass(ERROR_FG);
      expect(screen.getByText(words)).not.toHaveClass(ERROR);
      expect(screen.getByText(words).className).toContain('type-caption');
    }
  });

  test.each(['md', 'lg'] as const)('TextInput at %s keeps --color-error', size => {
    render(<TextInput label="A" size={size} error="bad" />);
    expect(screen.getByText('bad')).toHaveClass('type-body-sm', ERROR);
  });

  test('TextArea and TagInput: --color-error-fg at xs only', () => {
    render(
      <>
        <TextArea label="A" size="xs" error="area xs" />
        <TextArea label="B" error="area md" />
        <TagInput label="C" size="xs" availableTags={[]} value={[]} onChange={noop} error="tags xs" />
        <TagInput label="D" availableTags={[]} value={[]} onChange={noop} error="tags md" />
      </>
    );
    expect(screen.getByText('area xs')).toHaveClass('type-caption', ERROR_FG);
    expect(screen.getByText('tags xs')).toHaveClass('type-caption', ERROR_FG);
    expect(screen.getByText('area md')).toHaveClass('type-body-sm', ERROR);
    expect(screen.getByText('tags md')).toHaveClass('type-body-sm', ERROR);
  });
});

test("a disabled field's helper text: muted at caption size, greyed at lg", () => {
  render(
    <>
      <TextInput label="A" size="sm" disabled helperText="small" />
      <TextInput label="B" size="lg" disabled helperText="large" />
      <TextArea label="C" disabled helperText="area" />
      <TagInput label="D" disabled availableTags={[]} value={[]} onChange={noop} helperText="tags" />
    </>
  );
  for (const words of ['small', 'area', 'tags']) {
    expect(screen.getByText(words)).toHaveClass(MUTED);
    expect(screen.getByText(words)).not.toHaveClass(DISABLED);
  }
  expect(screen.getByText('large')).toHaveClass('type-body-sm', DISABLED);
});
