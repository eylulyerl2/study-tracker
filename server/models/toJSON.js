// The one toJSON transform shared by every schema: responses show "id" (a string) instead of "_id",
// and never the version key "__v".
export const toJSONOptions = {
  versionKey: false,
  transform(doc, ret) {
    const { _id, ...rest } = ret;
    return { id: String(_id), ...rest };
  },
};