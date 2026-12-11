import { interpolate } from 'flubber';
import { animate } from 'motion';
import { useEffect, useRef, useState } from 'react';
import Icons from './Icons';
import './MorphingIcon.scss';

export type IconName = keyof typeof Icons;

interface Props {
    icon: IconName;
    width?: number;
    height?: number;
}

const MORPH_SECONDS = 0.25;

function MorphingIcon({ icon, height, width }: Props) {
    const [firstShape] = useState(Icons[icon]);
    const path = useRef<SVGPathElement>(null);
    const shownShape = useRef(firstShape);

    useEffect(() => {
        const target = Icons[icon];
        const start = shownShape.current;
        if (start === target) {
            return;
        }
        const shapeAt = interpolate(start, target, { maxSegmentLength: 2 });
        const show = (shape: string) => {
            shownShape.current = shape;
            path.current?.setAttribute('d', shape);
        };
        const morph = animate(0, 1, {
            duration: MORPH_SECONDS,
            onUpdate: progress => show(shapeAt(progress)),
            onComplete: () => show(target),
        });
        return () => morph.stop();
    }, [icon]);

    return (
        <svg
            className="morphingIcon"
            width={width}
            height={height}
            viewBox="0 0 64 64"
            aria-hidden="true"
        >
            <path ref={path} d={firstShape} />
        </svg>
    );
}

export default MorphingIcon;
