from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import Mutamer


@receiver(post_delete, sender=Mutamer)
def delete_mutamer_passport_image(sender, instance, **kwargs):
    if instance.passport_image:
        instance.passport_image.delete(save=False)