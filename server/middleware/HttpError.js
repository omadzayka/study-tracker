//An error that already knows which HTTP status and message the client should get
export default class HttpError extends Error {
    constructor(status, message, details = [ ]) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.details = details;
    }
}