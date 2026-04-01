import CircuitBreaker from "opossum";

const options = {
    timeout: 60000, // 60 seconds - allows slower models to complete
    errorThresholdPercentage: 50, // When 50% of requests fail, trip the circuit
    resetTimeout: 30000, // After 30 seconds, try again.
    errorFilter: errorFilter
}

export function errorFilter(error: any): boolean {
    if (error.status >= 400 && error.status <= 499) {
        return true
    } else if (error.status >= 500 && error.status <= 599) {
        return false
    } else {
        return true
    }
}

export function createCircuit(action: any) {
    return new CircuitBreaker(action, options)
}