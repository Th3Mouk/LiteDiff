export function steepingGuide(tea: Tea, cups: number): Guide {
    const profile = brewingProfile(tea);
    if (profile === null) {
        return { title: tea.name, steps: [] };
    }

    const water = cups * profile.millilitresPerCup;
    const steps = [
        `Heat ${water} ml of water to ${profile.temperature} °C`,
        `Add ${cups * profile.gramsPerCup} g of leaves`,
        `Steep for ${profile.minutes} minutes`,
    ];

    return { title: tea.name, steps, caffeine: profile.caffeine };
}
