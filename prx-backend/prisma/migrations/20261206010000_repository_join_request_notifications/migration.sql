ALTER TABLE `Notification`
  MODIFY `type` ENUM('invitacion_repositorio', 'solicitud_union_repositorio') NOT NULL;
