const express = require('express');
const Joi = require('joi');
const validate = require('../middlewares/validate');
const {
  createEmployee, listEmployees, getEmployee, updateEmployee
} = require('../controllers/employees.controller');

const router = express.Router();

const createSchema = {
  body: Joi.object({
    nip: Joi.string().min(3).required(),
    name: Joi.string().min(3).required(),
    email: Joi.string().email().required(),
    role: Joi.string().valid('EMP','HR').default('EMP'),
    status: Joi.string().valid('ACTIVE','INACTIVE').default('ACTIVE')
  })
};

const updateSchema = {
  body: Joi.object({
    nip: Joi.string().min(3),
    name: Joi.string().min(3),
    email: Joi.string().email(),
    role: Joi.string().valid('EMP','HR'),
    status: Joi.string().valid('ACTIVE','INACTIVE')
  }).min(1)
};

router.post('/', validate(createSchema), createEmployee);
router.get('/', listEmployees);
router.get('/:id', getEmployee);
router.patch('/:id', validate(updateSchema), updateEmployee);

module.exports = router;
