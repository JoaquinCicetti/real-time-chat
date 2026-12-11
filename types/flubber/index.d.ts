declare module 'flubber' {
    interface Options {
        maxSegmentLength?: number;
    }
    export function interpolate(from: string, to: string, options?: Options): (t: number) => string;
}
