'use strict';

const BAYLAN_SLKR_ROW = Object.freeze({
    counterId: 'SLKR',
    counter: 'SLKR',
    tier: 'S',
    bannerScore: 63,
    undersize: 0,
    notes: ''
});

function expected5v5AfterBaylanSlkr(historical) {
    const expected = JSON.parse(JSON.stringify(historical));
    const baylan = expected['Baylan Skoll'];
    if (!Array.isArray(baylan) || baylan.some(row => row.counterId === BAYLAN_SLKR_ROW.counterId)) {
        throw new Error('Historical 5v5 fixture does not contain the expected Baylan pre-change row');
    }
    baylan.push({ ...BAYLAN_SLKR_ROW });
    return expected;
}

module.exports = { BAYLAN_SLKR_ROW, expected5v5AfterBaylanSlkr };
