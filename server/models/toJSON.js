//One shared JSON to every schema:
//expose 'id' (string) instead of '_id' and never sent '__v'

const toJSON = Object.freeze({
    virtuals: true,
    versionKey: true,
    transform(doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        return ret;
    },
});

export default toJSON;