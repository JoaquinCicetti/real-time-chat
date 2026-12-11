import MorphingIcon, { IconName } from '../MorphingIcon/MorphingIcon';
import './ToggleButton.scss';

interface Props {
    checked: boolean;
    toggle: () => void;
    label: string;
    checkedIcon: IconName;
    uncheckedIcon: IconName;
    big?: boolean;
}

function ToggleButton({ checked, toggle, label, checkedIcon, uncheckedIcon, big }: Props) {
    const size = big ? 32 : 18;

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={label}
            aria-pressed={checked}
            className={`toggleButton ${big ? 'big' : ''}`}
        >
            <MorphingIcon width={size} height={size} icon={checked ? checkedIcon : uncheckedIcon} />
        </button>
    );
}

export default ToggleButton;
