import { request } from './request.js';

export const listCourses = () => request('/courses');

export const getCourse = (id) => request(`/courses/${encodeURIComponent(id)}`);

export const createCourse = (course) => request('/courses', { method: 'POST', body: course });

export const updateCourse = (id, changes) =>
  request(`/courses/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });

export const deleteCourse = (id) =>
  request(`/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
