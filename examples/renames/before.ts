export function steepingGuide(tea: Tea, cups: number): Guide {
    const data = brewingProfile(tea);
    if (data === null) {
        return { title: tea.name, steps: [] };
    }

    const water = cups * data.millilitresPerCup;
    const steps = [
        `Heat ${water} ml of water to ${data.temperature} °C`,
        `Add ${cups * data.gramsPerCup} g of leaves`,
        `Steep for ${data.minutes} minutes`,
    ];

    return { title: tea.name, steps };
}
