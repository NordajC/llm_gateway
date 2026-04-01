async function runSimulation(prompt: string) {
    try {
        const res = await fetch('http://localhost:3000/v1/chat/completions', {
            method: "POST",
            body: JSON.stringify({
                messages: [{
                    role: "user",
                    content: prompt, 
                }]
            }),
            headers: {
                "Content-type": "application/json; charset=UTF-8"
            }
        });

        const data = await res.json();

        if (!data) {
            throw new Error('Simulation failed to retrieve mock data. Something wrong with controller.');
        }

        console.log(`✅ Success: ${data.model}`);
        return data.model
    } catch (error) {
        console.log(error)
    }
}
const prompts = [
    'what is the capital of France?',
    'who painted the Mona Lisa?',
    'how many rs are in the word strawberry?',
    'what are the 3 states of matter?'
]


async function main() {
    for (const prompt of prompts) {
        await runSimulation(prompt)
    }
}

main();

export { };