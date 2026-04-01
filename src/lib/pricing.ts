interface ModelPrice{
    input : number,
    output : number
}

const priceMap: Record<string, ModelPrice> = {
    'gpt-4o-mini': {
        input: 0.15,
        output: 0.075
    },
    'gpt-4o': {
        input: 2.50,
        output: 10.00
    },
    'gpt-5': {
        input: 1.25,
        output: 10.00
    },
    'gpt-5.1': {
        input: 1.25,
        output: 10.00
    },
    'gpt-5.2': {
        input: 1.75,
        output: 14.00
    }
}

export function calculateCosts(model: string, inputTokens: number, outputTokens: number) : number{
    
    
    const inputCost = priceMap[model].input;
    const outputCost = priceMap[model].output;

    const cost = ((inputTokens * inputCost)/1000000) + ((outputTokens * outputCost)/1000000)
    return cost
}

