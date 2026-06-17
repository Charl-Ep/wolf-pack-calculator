import { useEffect, useState } from 'react';

type PostfixTextInputProps = {
  label: string;
  value: string;
  postfix: string;
  inputDisabled?: boolean;
  widthClassName?: string;
  measureLabel: string;
  onCommit: (value: string) => string;
  onPostfixClick: () => void;
};

export function PostfixTextInput({
  label,
  value,
  postfix,
  inputDisabled,
  widthClassName,
  measureLabel,
  onCommit,
  onPostfixClick,
}: PostfixTextInputProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <label className={widthClassName ? `postfix-input ${widthClassName}` : 'postfix-input'}>
      <span>{label}</span>
      <span className="postfix-input-row">
        <input
          type="text"
          value={draft}
          disabled={inputDisabled}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            setDraft(onCommit(draft));
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
        />
        <button type="button" className="postfix-button" onClick={onPostfixClick}>
          <span className="postfix-button-measure" aria-hidden="true">{measureLabel}</span>
          <span className="postfix-button-label">{postfix}</span>
        </button>
      </span>
    </label>
  );
}
