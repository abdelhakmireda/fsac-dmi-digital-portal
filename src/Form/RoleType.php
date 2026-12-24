<?php

namespace App\Form;

use App\Entity\Role;
use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\Extension\Core\Type\TextareaType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\OptionsResolver\OptionsResolver;
use Symfony\Component\Validator\Constraints as Assert;

final class RoleType extends AbstractType
{
    public function buildForm(FormBuilderInterface $builder, array $options): void
    {
        $role = $options['data'] ?? null;
        $builder
            ->add('code', TextType::class, [
                'label' => 'Code du rôle',
                'disabled' => $role instanceof Role && $role->getId() !== null,
                'attr' => ['placeholder' => 'ROLE_EXEMPLE', 'maxlength' => 255],
                'constraints' => [
                    new Assert\NotBlank(),
                    new Assert\Regex(pattern: '/^ROLE_[A-Z0-9_]+$/D', message: 'Utilisez le format ROLE_EXEMPLE.'),
                    new Assert\Length(max: 255),
                ],
            ])
            ->add('libelle', TextType::class, [
                'label' => 'Libellé',
                'attr' => ['maxlength' => 255],
                'constraints' => [new Assert\NotBlank(), new Assert\Length(max: 255)],
            ])
            ->add('description', TextareaType::class, [
                'label' => 'Description',
                'required' => false,
                'attr' => ['rows' => 4],
            ]);
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults(['data_class' => Role::class]);
    }
}
