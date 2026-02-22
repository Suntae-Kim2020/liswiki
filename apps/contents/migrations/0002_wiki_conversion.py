# Wiki conversion migration
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('contents', '0001_initial'),
    ]

    operations = [
        # === Content model changes ===

        # Remove education-specific fields
        migrations.RemoveField(
            model_name='content',
            name='version',
        ),
        migrations.RemoveField(
            model_name='content',
            name='thumbnail',
        ),
        migrations.RemoveField(
            model_name='content',
            name='estimated_time',
        ),
        migrations.RemoveField(
            model_name='content',
            name='difficulty',
        ),
        migrations.RemoveField(
            model_name='content',
            name='prerequisites',
        ),
        migrations.RemoveField(
            model_name='content',
            name='learning_objectives',
        ),

        # Add last_edited_by field
        migrations.AddField(
            model_name='content',
            name='last_edited_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='edited_contents',
                to=settings.AUTH_USER_MODEL,
                verbose_name='최종 수정자',
            ),
        ),

        # Change status default to PUBLISHED and simplify choices
        migrations.AlterField(
            model_name='content',
            name='status',
            field=models.CharField(
                choices=[('DRAFT', '임시저장'), ('PUBLISHED', '공개')],
                default='PUBLISHED',
                max_length=10,
                verbose_name='공개 상태',
            ),
        ),

        # Change ordering to -updated_at
        migrations.AlterModelOptions(
            name='content',
            options={
                'ordering': ['-updated_at'],
                'verbose_name': '위키 페이지',
                'verbose_name_plural': '위키 페이지 목록',
            },
        ),

        # Add new index for last_edited_by
        migrations.AddIndex(
            model_name='content',
            index=models.Index(
                fields=['last_edited_by', '-updated_at'],
                name='contents_last_ed_idx',
            ),
        ),

        # === ContentVersion model changes ===

        # Remove old version field (part of unique_together)
        migrations.AlterUniqueTogether(
            name='contentversion',
            unique_together=set(),
        ),
        migrations.RemoveField(
            model_name='contentversion',
            name='version',
        ),

        # Add new fields
        migrations.AddField(
            model_name='contentversion',
            name='version_number',
            field=models.PositiveIntegerField(default=1, verbose_name='버전 번호'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='contentversion',
            name='title',
            field=models.CharField(default='', max_length=200, verbose_name='제목 스냅샷'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='contentversion',
            name='summary',
            field=models.TextField(blank=True, max_length=500, verbose_name='요약 스냅샷'),
        ),
        migrations.AddField(
            model_name='contentversion',
            name='content_length',
            field=models.PositiveIntegerField(default=0, verbose_name='콘텐츠 크기 (바이트)'),
        ),

        # Rename change_log to change_summary
        migrations.RenameField(
            model_name='contentversion',
            old_name='change_log',
            new_name='change_summary',
        ),
        migrations.AlterField(
            model_name='contentversion',
            name='change_summary',
            field=models.CharField(blank=True, max_length=500, verbose_name='편집 요약'),
        ),

        # Set new unique_together
        migrations.AlterUniqueTogether(
            name='contentversion',
            unique_together={('content', 'version_number')},
        ),

        # Update model options
        migrations.AlterModelOptions(
            name='contentversion',
            options={
                'ordering': ['-created_at'],
                'verbose_name': '위키 버전',
                'verbose_name_plural': '위키 버전 목록',
            },
        ),

        # Add indexes for ContentVersion
        migrations.AddIndex(
            model_name='contentversion',
            index=models.Index(
                fields=['created_by', '-created_at'],
                name='content_ver_created_idx',
            ),
        ),
        migrations.AddIndex(
            model_name='contentversion',
            index=models.Index(
                fields=['-created_at'],
                name='content_ver_created_at_idx',
            ),
        ),

    ]
