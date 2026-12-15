import { request } from './request.js';

function coursePath(id) {
  return `/api/courses/${encodeURIComponent(id)}`;
}

export function listCourses(signal) {
  return request('/api/courses', { signal });
}

export function getCourse(id, signal) {
  return request(coursePath(id), { signal });
}

export function createCourse(course) {
  return request('/api/courses', { method: 'POST', body: course });
}

export function updateCourse(id, changes) {
  return request(coursePath(id), { method: 'PATCH', body: changes });
}

export function deleteCourse(id) {
  return request(coursePath(id), { method: 'DELETE' });
}