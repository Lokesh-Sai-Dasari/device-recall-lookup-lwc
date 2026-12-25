import lwc from '@lwc/rollup-plugin';
import replace from '@rollup/plugin-replace';

const source = 'force-app/main/default/lwc';
export default {
    input: 'preview/main.js',
    output: { file: 'preview/dist/main.js', format: 'esm' },
    plugins: [
        lwc({ rootDir: '.', modules: [
            { dir: 'preview/modules' },
            { name: 'c/deviceRecallLookup', path: `${source}/deviceRecallLookup/deviceRecallLookup.js` },
            { name: 'c/recallMatch', path: `${source}/recallMatch/recallMatch.js` }
        ] }),
        replace({ 'process.env.NODE_ENV': JSON.stringify('production'), preventAssignment: true })
    ]
};
