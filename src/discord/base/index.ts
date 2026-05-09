import { setupCreators } from "@constatic/base";

const { createCommand, createEvent, createResponder } = setupCreators();

export class Command {
    constructor(options: any) {
        createCommand(options);
    }
}

export { createCommand, createEvent };

export function localCreateResponder(cfg: any) {
    createResponder(cfg);
    return cfg;
}
