// Compatibility exports for scripts and callers using the original schema names.
export {
    Event as eventsSchema,
    Participant as participantsSchema,
    Feedback as feedbackSchema,
    User as usersSchema,
    Role as rolesSchema,
    RoleAssignment as roleAssignmentsSchema,
    EventRequest as eventRequestsSchema,
    EventReview as eventReviewsSchema,
    Officer as officersSchema,
    Committee as committeesSchema,
    Organization as organizationSchema,
    InventoryHold as shopHoldsSchema,
    Order as shopPurchasesSchema,
    PromotionalPost as shopPostsSchema,
    DropInventory as shopCapacitySchema,
    UserProductCount as shopStudentUnitsSchema,
    CheckoutRevision as shopStudentCheckoutsSchema,
    ProductLimit as shopProductLimitsSchema,
    DefaultProductLimit as shopLimitDefaultSchema,
    StoreSettings as shopSettingsSchema
} from './index.js';
