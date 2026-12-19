'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readSource, compileSource, readCorrections, auditSource, applyCorrections } = require('../scripts/catalogue-source-lib');
const { sourceAtCommit } = require('../scripts/catalogue-release-lib');
const { diffPayloads } = require('../scripts/catalogue-audit-lib');
const root = path.join(__dirname, '..');
const document = readCorrections(path.join(root, 'catalogue/corrections/2026-12-04-gac-baylan5-1.json'));
const correction = document.corrections[0];
const before = auditSource(sourceAtCommit(root, document.baseline.commit).source, { historical: true }).payload;
const payload = compileSource(readSource(path.join(root, 'catalogue/source')).source);

function harness(owned) {
    const elements = { teamSelect: { options: ['Baylan Skoll'], value: 'Baylan Skoll' }, results: { innerHTML: '' } };
    const context = {
        __GAC_HELPER_TEST__: true,
        console, setTimeout, clearTimeout, navigator: {},
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        document: { getElementById: id => elements[id] || { innerHTML: '' }, querySelectorAll: () => [], querySelector: () => null }
    };
    vm.createContext(context);
    vm.runInContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), context);
    const run = code => vm.runInContext(code, context);
    run(`gacData=${JSON.stringify(payload.counters)};counterDefinitions=${JSON.stringify(payload.counterDefinitions)};characterDefinitions=${JSON.stringify(payload.characterDefinitions)};defenceTeams=${JSON.stringify(payload.defenceTeams)};defenceCompositions=${JSON.stringify(payload.defenceCompositions)};currentMode='5v5';counterFilter='available';ownedCharacters=${JSON.stringify(owned)};usedTeams=[];`);
    return { run, elements };
}

test('approved Baylan SLKR row is exact, isolated to one payload path, and uses generic roster and Round allocation', () => {
    assert.equal(correction.id, 'CR-2026-12-04-232-P01');
    const rows = payload.counters['5v5']['Baylan Skoll'];
    assert.deepEqual(rows.map(({ counterId, counter, tier, bannerScore, undersize, notes }) =>
        ({ counterId, counter, tier, bannerScore, undersize, notes })), [
        { counterId: 'JML', counter: 'Jedi Master Luke', tier: 'A', bannerScore: 61, undersize: 0, notes: '' },
        { counterId: 'JABBA', counter: 'Jabba', tier: 'S', bannerScore: 62, undersize: 0, notes: '' },
        { counterId: 'SLKR', counter: 'SLKR', tier: 'S', bannerScore: 63, undersize: 0, notes: '' }
    ]);
    assert.deepEqual(diffPayloads(before, compileSource(applyCorrections(
        sourceAtCommit(root, document.baseline.commit).source, [correction]))).map(change => change.path).sort(), correction.expectedPayloadPaths);
    assert.deepEqual(payload.counterDefinitions.SLKR, {
        name: 'SLKR',
        required: ['SUPREME_LEADER_KYLO_REN'],
        recommended: []
    });

    const { run, elements } = harness(['SUPREME_LEADER_KYLO_REN']);
    run('showCounters()');
    assert.match(elements.results.innerHTML, /SLKR/);
    assert.match(elements.results.innerHTML, /63/);
    run(`board=createRoundBoard('KYBER','5v5',[{territory:'FRONT_TOP',type:'SQUAD',teamCount:1}],'opponent','round','now');board.teams[0].name='Baylan Skoll';roundPlan=computeRoundPlan();`);
    assert.equal(run('roundPlan.assign["FRONT_TOP:0"].counterId'), 'SLKR');
    assert.equal(run(`getCounterStatus('SLKR')`), 'available');

    run(`usedTeams=['SLKR_HUX_KRU'];roundPlan=computeRoundPlan();`);
    assert.equal(run(`getCounterStatus('SLKR')`), 'spent');
    assert.notEqual(run('roundPlan.assign["FRONT_TOP:0"]?.counterId'), 'SLKR');
});
