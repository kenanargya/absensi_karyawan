function validate(schemaObj) {
  return (req, res, next) => {
    const errors = [];

    if (schemaObj.body) {
      const { error, value } = schemaObj.body.validate(req.body, { abortEarly: false });
      if (error) errors.push(...error.details.map(d => d.message));
      else req.body = value;
    }

    if (schemaObj.query) {
      const { error, value } = schemaObj.query.validate(req.query, { abortEarly: false });
      if (error) errors.push(...error.details.map(d => d.message));
      else req.query = value;
    }

    if (errors.length) return res.status(400).json({ errors });
    next();
  };
}
module.exports = validate;
